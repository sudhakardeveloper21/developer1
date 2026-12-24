export const CLIENT_REVISION_LIMIT = 2;

export function clientRevisionLimit(_allowed?: number | null) {
  return CLIENT_REVISION_LIMIT;
}

export function revisionsRemaining(used?: number | null, allowed?: number | null) {
  return Math.max(clientRevisionLimit(allowed) - Number(used || 0), 0);
}
