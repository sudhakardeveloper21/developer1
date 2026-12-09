import { lookupSessionProfile, type SessionProfile } from "@/lib/auth/session";

export type ApiAuthFailure = { error: string; status: number };

export async function requireStaffForApi(): Promise<SessionProfile | ApiAuthFailure> {
  const result = await lookupSessionProfile();
  if (result.status === "no_session") {
    return { error: "Unauthorized", status: 401 };
  }
  if (result.status !== "ok") {
    return { error: "Profile unavailable", status: 403 };
  }
  if (result.profile.role === "client") {
    return { error: "Forbidden", status: 403 };
  }
  return result.profile;
}

export function isApiAuthFailure(
  value: SessionProfile | ApiAuthFailure,
): value is ApiAuthFailure {
  return "error" in value && "status" in value;
}