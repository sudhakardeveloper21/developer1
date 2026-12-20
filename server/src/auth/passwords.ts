import crypto from "node:crypto";
import bcrypt from "bcryptjs";

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  if (!stored) return false;
  if (stored.startsWith("pbkdf2_sha256$")) {
    const [, iterations, salt, hash] = stored.split("$");
    const derived = crypto.pbkdf2Sync(password, salt, Number(iterations), 32, "sha256").toString("base64");
    return crypto.timingSafeEqual(Buffer.from(derived), Buffer.from(hash));
  }
  return bcrypt.compare(password, stored);
}

export function needsRehash(stored: string): boolean {
  return stored.startsWith("pbkdf2_");
}
