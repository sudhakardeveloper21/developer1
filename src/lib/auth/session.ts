import { cache } from "react";
import { createClient, trustedAuthUserId } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { AppRole } from "@/lib/constants/roles";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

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

/** Loads the signed-in user's app profile with an explicit failure reason. */
async function lookupSessionProfileUncached(): Promise<ProfileLookupResult> {
  const supabase = await createClient();
  const middlewareUserId = await trustedAuthUserId();

  let {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session) {
      await supabase.auth.refreshSession();
      ({
        data: { user },
        error: userError,
      } = await supabase.auth.getUser());
    }
  }

  if (user) {
    return lookupSessionProfileWithUser(supabase, user);
  }

  if (middlewareUserId) {
    const trusted = await lookupSessionProfileWithUser(supabase, { id: middlewareUserId });
    if (trusted.status !== "db_error") {
      return trusted;
    }
    const adminTrusted = await lookupSessionProfileWithAdmin(middlewareUserId);
    if (adminTrusted) return adminTrusted;
    return trusted;
  }

  if (userError) {
    return { status: "no_session", message: userError.message, code: userError.code };
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session?.user) {
    return lookupSessionProfileWithUser(supabase, session.user);
  }

  return { status: "no_session" };
}

export const lookupSessionProfile = cache(lookupSessionProfileUncached);

async function lookupSessionProfileWithAdmin(userId: string): Promise<ProfileLookupResult | null> {
  try {
    const admin = createAdminClient();
    const { data: profile, error } = await admin
      .from("users")
      .select("id, org_id, email, full_name, role, is_active")
      .eq("id", userId)
      .maybeSingle();
    if (error || !profile?.id) {
      return null;
    }
    if (profile.is_active === false) {
      return { status: "inactive" };
    }
    return { status: "ok", profile: mapProfileRow(profile) };
  } catch {
    return null;
  }
}

async function lookupSessionProfileWithUser(
  supabase: Awaited<ReturnType<typeof createClient>>,
  user: { id: string },
): Promise<ProfileLookupResult> {

  type UserProfileRow = {
    id: string;
    org_id: string;
    email: string;
    full_name: string | null;
    role: string;
    is_active: boolean;
  };

  const { data: profile, error } = await supabase
    .from("users")
    .select("id, org_id, email, full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  let row: UserProfileRow | null = profile;

  if (error || !row) {
    const adminFallback = await lookupSessionProfileWithAdmin(user.id);
    if (adminFallback) {
      return adminFallback;
    }

    const { data: rpcRow, error: rpcError } = await supabase.rpc("current_app_user");
    if (rpcError || !rpcRow) {
      if (error) {
        return { status: "db_error", message: error.message, code: error.code };
      }
      if (rpcError) {
        return { status: "db_error", message: rpcError.message, code: rpcError.code };
      }
      return { status: "not_found" };
    }
    row = rpcRow as UserProfileRow;
  }

  if (!row?.id) {
    return { status: "not_found" };
  }

  if (row.is_active === false) {
    return { status: "inactive" };
  }

  return { status: "ok", profile: mapProfileRow(row) };
}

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
  const trustedId = await trustedAuthUserId();
  const result = await lookupSessionProfile();

  if (result.status === "no_session") {
    if (trustedId) {
      const supabase = await createClient();
      const retry = await lookupSessionProfileWithUser(supabase, { id: trustedId });
      if (retry.status === "ok") return retry.profile;
    }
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
  const path = h.get("x-pathname");
  if (path && path.startsWith("/") && !path.startsWith("//")) return path;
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