const DELETED = "Deleted";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value) && !(value instanceof Date);
}

function markDeletedUser(user: Record<string, unknown>) {
  user.firstName = DELETED;
  user.lastName = "";
  user.email = "";
  user.deleted = true;
}

export function applyDeletedLabels(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => applyDeletedLabels(item));
  if (!isRecord(value)) return value;

  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value)) {
    output[key] = applyDeletedLabels(nested);
  }

  const user = isRecord(output.user) ? output.user : null;
  const userDeleted = Boolean(output.deletedAt) || Boolean(user?.deletedAt) || user?.deleted === true;
  if (output.deletedAt && typeof output.email === "string" && typeof output.role === "string") {
    markDeletedUser(output);
  }
  if (userDeleted && user) markDeletedUser(user);
  if ((output.accountStatus === "deleted" || userDeleted) && typeof output.companyName === "string") {
    output.companyName = DELETED;
  }
  if (output.employmentStatus === "deleted" || (userDeleted && typeof output.publicId === "string" && String(output.publicId).startsWith("EMP"))) {
    output.name = DELETED;
  }
  if (typeof output.author === "object" && isRecord(output.author) && (output.author.deletedAt || output.author.deleted)) {
    markDeletedUser(output.author);
  }
  return output;
}
