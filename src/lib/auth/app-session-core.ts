import { createHmac, timingSafeEqual } from "crypto";
import { serialize } from "cookie";
import type { Session } from "@supabase/supabase-js";
import { APP_SESSION_COOKIE } from "@/lib/auth/app-session-cookie";

export { APP_SESSION_COOKIE };

const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7;

export type AppSessionPayload =
  | {
      v: 1;
      sub: string;
      at: string;
      rt: string;
      exp: number;
    }
  | {
      v: 3;
      sid: string;
      sub: string;
      exp: number;
    };

function sessionSecret(): string {
  const secret =
    process.env.SESSION_SECRET?.trim() ||
    process.env.CRON_SECRET?.trim();
  if (!secret) {
    throw new Error("SESSION_SECRET or CRON_SECRET must be set for app sessions");
  }
  return secret;
}

function sign(payloadB64: string): string {
  return createHmac("sha256", sessionSecret()).update(payloadB64).digest("base64url");
}

/** Legacy v1 cookie (tokens inline). Prefer `persistServerAppSession` for v3. */
export function packAppSession(session: Session): AppSessionPayload {
  return {
    v: 1,
    sub: session.user.id,
    at: session.access_token,
    rt: session.refresh_token,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
  };
}

export function isAppSessionPayload(raw: unknown): raw is AppSessionPayload {
  if (!raw || typeof raw !== "object") return false;
  const p = raw as AppSessionPayload;
  if (p.exp < Math.floor(Date.now() / 1000)) return false;
  if (p.v === 1) return Boolean(p.sub && p.at && p.rt);
  if (p.v === 3) return Boolean(p.sub && p.sid);
  return false;
}

export function encodeAppSession(payload: AppSessionPayload): string {
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${b64}.${sign(b64)}`;
}

export function decodeAppSession(token: string | undefined | null): AppSessionPayload | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const b64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const expected = sign(b64);
  try {
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }
  try {
    const payload = JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as unknown;
    if (!isAppSessionPayload(payload)) return null;
    return payload;
  } catch {
    return null;
  }
}

export function cookieOptions() {
  const secure = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
  return {
    path: "/",
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    maxAge: SESSION_MAX_AGE_SEC,
  };
}

export function buildAppSessionSetCookieHeader(payload: AppSessionPayload): string {
  return serialize(APP_SESSION_COOKIE, encodeAppSession(payload), cookieOptions());
}

export function buildAppSessionClearCookieHeader(): string {
  return serialize(APP_SESSION_COOKIE, "", {
    ...cookieOptions(),
    maxAge: 0,
  });
}

type CookieReader = {
  get(name: string): { value: string } | undefined;
};

export function readAppSessionFromCookies(reader: CookieReader): AppSessionPayload | null {
  return decodeAppSession(reader.get(APP_SESSION_COOKIE)?.value);
}