import { createClient } from "@/lib/supabase/server";
import type { AppRole } from "@/lib/constants/roles";
import { redirect } from "next/navigation";

export type SessionProfile = {
  id: string;
  orgId: string;
  email: string;
  fullName: string | null;
  role: AppRole;
  isActive: boolean;
};

export async function getSessionProfile(): Promise<SessionProfile | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase
    .from("users")
    .select("id, org_id, email, full_name, role, is_active")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) return null;

  return {
    id: profile.id,
    orgId: profile.org_id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role as AppRole,
    isActive: profile.is_active,
  };
}

type LoginRedirectReason = "profile_missing" | "profile_inactive" | "session_invalid";

function redirectToLogin(reason: LoginRedirectReason, nextPath?: string): never {
  const params = new URLSearchParams({ error: reason });
  if (nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")) {
    params.set("next", nextPath);
  }
  redirect(`/login?${params.toString()}`);
}

export async function requireProfile(nextPath?: string): Promise<SessionProfile> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirectToLogin("session_invalid", nextPath);
  }

  const { data: profile, error } = await supabase
    .from("users")
    .select("id, org_id, email, full_name, role, is_active")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !profile) {
    redirectToLogin("profile_missing", nextPath);
  }

  if (!profile.is_active) {
    redirectToLogin("profile_inactive", nextPath);
  }

  return {
    id: profile.id,
    orgId: profile.org_id,
    email: profile.email,
    fullName: profile.full_name,
    role: profile.role as AppRole,
    isActive: profile.is_active,
  };
}

export async function requireStaff(): Promise<SessionProfile> {
  const profile = await requireProfile("/crm");
  if (profile.role === "client") redirect("/portal");
  return profile;
}

export async function requireClient(): Promise<SessionProfile> {
  const profile = await requireProfile("/portal");
  if (profile.role !== "client") redirect("/crm");
  return profile;
}