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

export async function requireProfile(): Promise<SessionProfile> {
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  return profile;
}

export async function requireStaff(): Promise<SessionProfile> {
  const profile = await requireProfile();
  if (profile.role === "client") redirect("/portal");
  return profile;
}

export async function requireClient(): Promise<SessionProfile> {
  const profile = await requireProfile();
  if (profile.role !== "client") redirect("/crm");
  return profile;
}