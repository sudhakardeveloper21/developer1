import { unstable_noStore as noStore } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/constants/roles";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authDiag } from "@/lib/auth/diagnostics";
import { isBrowserNavigationPath } from "@/lib/auth/routing";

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

/** Authentication only — is there a valid Supabase user for this request? */
export async function getAuthenticatedUser() {
  noStore();
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  authDiag("auth.getUser", {
    hasUser: Boolean(user?.id),
    errorCode: error?.code,
    errorMessage: error?.message,
  });
  return { user, error };
}

/** Authorization — load application profile for an authenticated user id. */
async function loadProfileForUserId(userId: string): Promise<ProfileLookupResult> {
  const supabase = await createClient();

  const { data: profile, error } = await supabase
    .from("users")
    .select("id, org_id, email, full_name, role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    authDiag("auth.profile.db_error", { code: error.code, message: error.message, userId });
    return { status: "db_error", message: error.message, code: error.code };
  }

  if (!profile?.id) {
    const { data: rpcRow, error: rpcError } = await supabase.rpc("current_app_user");
    if (rpcError) {
      authDiag("auth.profile.rpc_error", { code: rpcError.code, message: rpcError.message });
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

  return { status: "ok", profile: mapProfileRow(profile) };
}

async function lookupSessionProfileUncached(): Promise<ProfileLookupResult> {
  noStore();
  const { user, error: userError } = await getAuthenticatedUser();

  if (!user?.id) {
    return {
      status: "no_session",
      message: userError?.message,
      code: userError?.code,
    };
  }

  const result = await loadProfileForUserId(user.id);
  if (result.status === "ok") {
    authDiag("auth.profile.ok", { userId: result.profile.id, role: result.profile.role });
  }
  return result;
}

export async function lookupSessionProfile(): Promise<ProfileLookupResult> {
  return lookupSessionProfileUncached();
}

export async function getSessionProfile(): Promise<SessionProfile | null> {
  const result = await lookupSessionProfile();
  return result.status === "ok" ? result.profile : null;
}

function redirectToLogin(nextPath?: string): never {
  authDiag("auth.redirect.login", { nextPath });
  const params = new URLSearchParams();
  if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
    params.set("next", nextPath);
  }
  const q = params.toString();
  redirect(q ? `/login?${q}` : "/login");
}

function redirectToAccountIssue(
  code: "profile_missing" | "profile_inactive" | "profile_access",
  nextPath?: string,
): never {
  authDiag("auth.redirect.accountIssue", { code, nextPath });
  const params = new URLSearchParams({ code });
  if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
    params.set("next", nextPath);
  }
  redirect(`/auth/account-issue?${params.toString()}`);
}

async function currentPathForAuth(): Promise<string> {
  const h = await headers();
  const invokePath = h.get("x-cc-pathname");
  if (invokePath && isBrowserNavigationPath(invokePath)) return invokePath;

  const referer = h.get("referer");
  if (referer) {
    try {
      const refPath = new URL(referer).pathname;
      if (isBrowserNavigationPath(refPath)) return refPath;
    } catch {
      // ignore
    }
  }
  return "/crm";
}

/** Requires authenticated user + valid profile. Only `no_session` sends user to login. */
export async function requireProfile(nextPath?: string): Promise<SessionProfile> {
  const result = await lookupSessionProfile();

  if (result.status === "no_session") {
    redirectToLogin(nextPath);
  }
  if (result.status === "db_error") {
    redirectToAccountIssue("profile_access", nextPath);
  }
  if (result.status === "not_found") {
    redirectToAccountIssue("profile_missing", nextPath);
  }
  if (result.status === "inactive") {
    redirectToAccountIssue("profile_inactive", nextPath);
  }

  if (result.status !== "ok") {
    redirectToAccountIssue("profile_missing", nextPath);
  }

  return result.profile;
}

export async function requireStaff(): Promise<SessionProfile> {
  const profile = await requireProfile(await currentPathForAuth());
  if (profile.role === "client") {
    redirect("/access-denied?area=crm");
  }
  return profile;
}

export async function requireClient(): Promise<SessionProfile> {
  const profile = await requireProfile("/portal");
  if (profile.role !== "client") {
    redirect("/access-denied?area=portal");
  }
  return profile;
}