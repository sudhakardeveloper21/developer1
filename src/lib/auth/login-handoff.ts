import { createHmac, timingSafeEqual } from "crypto";
import { getSessionSigningSecret } from "@/lib/env";

function handoffSig(sid: string, exp: number, secret: string): string {
  return createHmac("sha256", secret).update(`login-handoff:${sid}:${exp}`).digest("base64url");
}

export function buildLoginHandoffQuery(sid: string, exp: number): { sid: string; exp: string; sig: string } {
  const secret = getSessionSigningSecret();
  if (!secret) throw new Error("session_secret_missing");
  return {
    sid,
    exp: String(exp),
    sig: handoffSig(sid, exp, secret),
  };
}

export function verifyLoginHandoff(sid: string, exp: number, sig: string): boolean {
  const secret = getSessionSigningSecret();
  if (!secret || !sid || !sig || !Number.isFinite(exp)) return false;
  if (exp < Math.floor(Date.now() / 1000)) return false;
  const expected = handoffSig(sid, exp, secret);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    return a.length === b.length && timingSafeEqual(a, b);
  } catch {
    return false;
  }
}