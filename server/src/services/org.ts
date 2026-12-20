import type { CurrentUser } from "../types.js";

export function organizationIdFor(user: CurrentUser): string | null {
  return user.administratorProfile?.organizationId
    || user.employeeProfile?.organizationId
    || user.clientProfile?.organizationId
    || null;
}

export function requireOrganizationId(user: CurrentUser): string {
  const id = organizationIdFor(user);
  if (!id) throw new Error("Organization not found.");
  return id;
}
