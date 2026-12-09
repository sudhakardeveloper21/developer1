import { cache } from "react";
import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/lib/constants/roles";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authDiag } from "@/lib/auth/diagnostics";

export type SessionProfile = {
  id: string;
  orgId: string;
  email: string;
  fullName: string | null;
  role: AppRole;
  isActive: boolean;
};

export type ProfileLookupStatus =
  | "ok"
  | "no_session"
  | "not_found"
  | "inactive"
  | "db_error";

export type ProfileLookupResult =
  | { status: "ok"; profile: SessionProfile }
  | { status: Exclude<ProfileLookupStatus, "ok">; message?: string; code?: string };

function mapProfileRow(profile: {
  id: string;
  org_id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_active: boolean;
}): SessionProfile {
  return {
    id: profile.id,
    orgId: profile.org_id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role as AppRole,
    isActive: profile.is_active,
  };
}

type UserProfileRow = {
  id: string;
  org_id: string;
  email: string;
  full_name: string | null;
  role: string;
  is_active: boolean;
};

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function loadProfileByUserId(userId: string): Promise<ProfileLookupResult> {
  try {
    const admin = createAdminClient();
    const { data: profile, error } = await admin
      .from("users")
      .select("id, org_id, email, full_name, role, is_active")
      .eq("id", userId)
      .maybeSingle();

    if (error) {
      return { status: "db_error", message: error.message, code: error.code };
    }
    if (!profile?.id) {
      return { status: "not_found" };
    }
    if (profile.is_active === false) {
      return { status: "inactive" };
    }
    authDiag("session.profile.attested", { userId: profile.id, role: profile.role });
    return { status: "ok", profile: mapProfileRow(profile) };
  } catch (e) {
    return {
      status: "db_error",
      message: e instanceof Error ? e.message : "admin_unavailable",
    };
  }
}

async function lookupSessionProfileUncached(): Promise<ProfileLookupResult> {
  noStore();
  const h = await headers();
  const attestedUserId = h.get("x-auth-user-id");
  const attestedEmail = h.get("x-auth-email");

  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  authDiag("session.getUser", {
    hasUser: Boolean(user),
    attestedUserId: attestedUserId ?? undefined,
    errorCode: userError?.code,
    errorMessage: userError?.message,
  });

  const effectiveUserId = user?.id ?? (attestedUserId && UUID_RE.test(attestedUserId) ? attestedUserId : null);

  if (!effectiveUserId) {
    return {
      status: "no_session",
      message: userError?.message,
      code: userError?.code,
    };
  }

  if (!user && attestedUserId) {
    return loadProfileByUserId(attestedUserId);
  }

  const { data: profile, error } = await supabase
    .from("users")
    .select("id, org_id, email, full_name, role, is_active")
    .eq("id", effectiveUserId)
    .maybeSingle();

  if (error) {
    authDiag("session.profile.db_error", {
      code: error.code,
      message: error.message,
      userId: effectiveUserId,
    });
    if (error.code === "42501" || error.message.includes("permission denied")) {
      if (attestedUserId) {
        return loadProfileByUserId(attestedUserId);
      }
      return {
        status: "db_error",
        message:
          "Database GRANT missing for authenticated role. Apply migration 20251209183000_authenticated_table_grants.sql in Supabase.",
        code: error.code,
      };
    }
    return { status: "db_error", message: error.message, code: error.code };
  }

  if (!profile?.id) {
    const { data: rpcRow, error: rpcError } = await supabase.rpc("current_app_user");
    if (rpcError) {
      if (attestedUserId) {
        return loadProfileByUserId(attestedUserId);
      }
      authDiag("session.profile.rpc_error", { code: rpcError.code, message: rpcError.message });
      return { status: "db_error", message: rpcError.message, code: rpcError.code };
    }
    if (!rpcRow) {
      return { status: "not_found" };
    }
    const row = rpcRow as UserProfileRow;
    if (row.is_active === false) {
      return { status: "inactive" };
    }
    return { status: "ok", profile: mapProfileRow(row) };
  }

  if (profile.is_active === false) {
    return { status: "inactive" };
  }

  if (attestedEmail && profile.email && attestedEmail !== profile.email) {
    authDiag("session.profile.email_mismatch", { attestedEmail, profileEmail: profile.email });
  }

  authDiag("session.profile.ok", { userId: profile.id, role: profile.role });
  return { status: "ok", profile: mapProfileRow(profile) };
}

export const lookupSessionProfile = cache(lookupSessionProfileUncached);

export async function getSessionProfile(): Promise<SessionProfile | null> {
  const result = await lookupSessionProfile();
  return result.status === "ok" ? result.profile : null;
}

type LoginRedirectReason =
  | "profile_missing"
  | "profile_inactive"
  | "profile_access"
  | "session_invalid"
  | "sign_in";

function redirectToLogin(reason: LoginRedirectReason, nextPath?: string): never {
  authDiag("session.redirectLogin", { reason, nextPath });
  const params = new URLSearchParams();
  if (reason !== "sign_in") {
    params.set("error", reason);
  }
  if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
    params.set("next", nextPath);
  }
  const q = params.toString();
  redirect(q ? `/login?${q}` : "/login");
}

export async function requireProfile(nextPath?: string): Promise<SessionProfile> {
  const result = await lookupSessionProfile();

  if (result.status === "no_session") {
    redirectToLogin("sign_in", nextPath);
  }
  if (result.status === "db_error") {
    redirectToLogin("profile_access", nextPath);
  }
  if (result.status === "not_found") {
    redirectToLogin("profile_missing", nextPath);
  }
  if (result.status === "inactive") {
    redirectToLogin("profile_inactive", nextPath);
  }

  if (result.status !== "ok") {
    redirectToLogin("profile_missing", nextPath);
  }

  return result.profile;
}

async function currentPathForAuth(): Promise<string> {
  const h = await headers();
  const path = h.get("x-pathname") ?? h.get("x-middleware-pathname");
  if (path && path.startsWith("/") && !path.startsWith("//")) return path;

  const referer = h.get("referer");
  if (referer) {
    try {
      const refPath = new URL(referer).pathname;
      if (refPath.startsWith("/") && !refPath.startsWith("//")) return refPath;
    } catch {
      // ignore
    }
  }

  return "/crm";
}

export async function requireStaff(): Promise<SessionProfile> {
  const profile = await requireProfile(await currentPathForAuth());
  if (profile.role === "client") redirect("/portal");
  return profile;
}

export async function requireClient(): Promise<SessionProfile> {
  const profile = await requireProfile("/portal");
  if (profile.role !== "client") redirect("/crm");
  return profile;
}