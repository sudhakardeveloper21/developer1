export const publicUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  accountStatus: true,
  isActive: true,
  profileImage: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const publicUserInclude = { select: publicUserSelect } as const;

const SECRET_KEYS = new Set(["passwordHash", "password_hash"]);

export function stripSensitiveFields(value: unknown, allowDateOfBirth = false): unknown {
  if (Array.isArray(value)) return value.map((item) => stripSensitiveFields(item, allowDateOfBirth));
  if (!value || typeof value !== "object") return value;
  if (value instanceof Date) return value;
  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEYS.has(key)) continue;
    if (!allowDateOfBirth && (key === "dateOfBirth" || key === "date_of_birth")) continue;
    output[key] = stripSensitiveFields(nested, allowDateOfBirth);
  }
  return output;
}
