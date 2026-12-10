import { createHmac, timingSafeEqual } from "crypto";
import { serialize } from "cookie";
import type { Session } from "@supabase/supabase-js";
import { APP_SESSION_COOKIE } from "@/lib/auth/app-session-cookie";
import { getSessionSigningSecret, isProductionCookieContext } from "@/lib/env";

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
      /** Compact cookie: refresh token only (no oversized access JWT). */
      v: 2;
      sub: string;
      rt: string;
      exp: number;
    }
  | {
      v: 3;
      sid: string;
      sub: string;
      exp: number;
    };

function sign(payloadB64: string, secret: string): string {
  return createHmac("sha256", secret).update(payloadB64).digest("base64url");
}

export class AppSessionConfigError extends Error {
  readonly code = "session_secret_missing";
  constructor() {
    super("SESSION_SECRET or CRON_SECRET must be set for app sessions");
    this.name = "AppSessionConfigError";
  }
}

/** Compact signed cookie — refresh token only (fits browser cookie limits). */
export function packAppSession(session: Session): AppSessionPayload {
  return {
    v: 2,
    sub: session.user.id,
    rt: session.refresh_token,
    exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
  };
}

export function isAppSessionPayload(raw: unknown): raw is AppSessionPayload {
  if (!raw || typeof raw !== "object") return false;
  const p = raw as AppSessionPayload;
  if (p.exp < Math.floor(Date.now() / 1000)) return false;
  if (p.v === 1) return Boolean(p.sub && p.at && p.rt);
  if (p.v === 2) return Boolean(p.sub && p.rt);
  if (p.v === 3) return Boolean(p.sub && p.sid);
  return false;
}

export function encodeAppSession(payload: AppSessionPayload): string {
  const secret = getSessionSigningSecret();
  if (!secret) throw new AppSessionConfigError();
  const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${b64}.${sign(b64, secret)}`;
}

export function decodeAppSession(token: string | undefined | null): AppSessionPayload | null {
  if (!token) return null;
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const b64 = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const secret = getSessionSigningSecret();
  if (!secret) return null;
  const expected = sign(b64, secret);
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
  const secure = isProductionCookieContext();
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