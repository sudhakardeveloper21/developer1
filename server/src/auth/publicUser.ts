export const publicUserSelect = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  role: true,
  accountStatus: true,
  isActive: true,
  deletedAt: true,
  profileImage: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const publicUserInclude = { select: publicUserSelect } as const;

const SECRET_KEYS = new Set(["passwordHash", "password_hash"]);

function isDecimalLike(value: object) {
  const candidate = value as { toFixed?: unknown; toJSON?: unknown; d?: unknown; e?: unknown; s?: unknown };
  return typeof candidate.toFixed === "function" && typeof candidate.toJSON === "function" && "d" in candidate && "e" in candidate && "s" in candidate;
}

export function stripSensitiveFields(value: unknown, allowDateOfBirth = false): unknown {
  if (Array.isArray(value)) return value.map((item) => stripSensitiveFields(item, allowDateOfBirth));
  if (!value || typeof value !== "object") return value;
  if (value instanceof Date) return value;
  if (isDecimalLike(value)) return String(value);
  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (SECRET_KEYS.has(key)) continue;
    if (!allowDateOfBirth && (key === "dateOfBirth" || key === "date_of_birth")) continue;
    output[key] = stripSensitiveFields(nested, allowDateOfBirth);
  }
  return output;
}

const MONEY_KEYS = new Set([
  "amount",
  "amountReceived",
  "agreedPrice",
  "basePrice",
  "billed",
  "compareAtPrice",
  "gst",
  "gstAmount",
  "gstRate",
  "outstanding",
  "packageSnapshotPrice",
  "price",
  "priceSnapshot",
  "promotionalPrice",
  "received",
  "subtotal",
  "total",
  "value",
]);

export function stripMoneyFields(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => stripMoneyFields(item));
  if (!value || typeof value !== "object" || value instanceof Date) return value;
  const output: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (MONEY_KEYS.has(key)) continue;
    output[key] = stripMoneyFields(nested);
  }
  return output;
}
