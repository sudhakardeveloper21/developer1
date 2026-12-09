export const ASSIGNED_STAFF_METADATA_KEY = "assigned_staff_id";

export function assignedStaffIdFromMetadata(metadata: unknown): string | null {
  if (!metadata || typeof metadata !== "object") return null;
  const raw = (metadata as Record<string, unknown>)[ASSIGNED_STAFF_METADATA_KEY];
  return typeof raw === "string" && raw.length > 0 ? raw : null;
}