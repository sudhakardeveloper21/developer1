import { randomUUID } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { cache } from "react";
import { tryCreateAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicEnv } from "@/lib/env";
import type { AppSessionPayload } from "@/lib/auth/app-session-core";
import { encodeAppSession, packAppSession } from "@/lib/auth/app-session-core";
import { logAuthRouteError } from "@/lib/auth/auth-route-error";
import { authDiag } from "@/lib/auth/diagnostics";

const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7;

/** Persist refresh token server-side; cookie carries only signed session id (v3). */
export async function persistServerAppSession(session: Session): Promise<AppSessionPayload> {
  const sid = randomUUID();
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC;
  const expiresAt = new Date(exp * 1000).toISOString();

  try {
    const admin = tryCreateAdminClient();
    if (!admin) {
      return packAppSession(session);
    }

    const { error } = await admin.from("app_sessions").insert({
      id: sid,
      user_id: session.user.id,
      refresh_token: session.refresh_token,
      expires_at: expiresAt,
    });

    if (error) {
      logAuthRouteError("persistServerAppSession", error, {
        code: error.code,
        hint: "fallback_v2_cookie",
      });
      const v2 = packAppSession(session);
      const bytes = Buffer.byteLength(encodeAppSession(v2), "utf8");
      authDiag("persistServerAppSession.v2_fallback", { bytes, tooLarge: bytes > 3800 });
      return v2;
    }

    return { v: 3, sid, sub: session.user.id, exp };
  } catch (err) {
    logAuthRouteError("persistServerAppSession", err, { hint: "fallback_v2_cookie" });
    return packAppSession(session);
  }
}

export async function revokeServerAppSession(sid: string): Promise<void> {
  try {
    const admin = tryCreateAdminClient();
    if (!admin) return;
    await admin.from("app_sessions").delete().eq("id", sid);
  } catch {
    // ignore
  }
}

async function refreshFullSessionFromRefreshToken(refreshToken: string): Promise<Session | null> {
  const env = getSupabasePublicEnv();
  if (!env.ok || !refreshToken) return null;

  const supabase = createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session?.access_token) {
    authDiag("app_session.refresh_failed", { message: error?.message, code: error?.code });
    return null;
  }
  return data.session;
}

async function refreshAccessFromRefreshToken(
  refreshToken: string,
): Promise<{ accessToken: string; refreshToken: string } | null> {
  const env = getSupabasePublicEnv();
  if (!env.ok || !refreshToken) return null;

  const supabase = createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });
  if (error || !data.session?.access_token || !data.session.refresh_token) {
    authDiag("app_session.refresh_failed", { message: error?.message, code: error?.code });
    return null;
  }

  return {
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
  };
}

async function accessTokenForPayloadUncached(payload: AppSessionPayload): Promise<string | null> {
  const env = getSupabasePublicEnv();
  if (!env.ok) return null;

  // Legacy v1: try access JWT first, then refresh.
  if (payload.v === 1 && payload.at) {
    const supabase = createClient(env.url, env.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.auth.getUser(payload.at);
    if (!error && data.user) return payload.at;
    const refreshed = await refreshAccessFromRefreshToken(payload.rt);
    return refreshed?.accessToken ?? null;
  }

  if (payload.v === 2) {
    const refreshed = await refreshAccessFromRefreshToken(payload.rt);
    return refreshed?.accessToken ?? null;
  }

  if (payload.v === 3) {
    try {
      const admin = tryCreateAdminClient();
      if (!admin) return null;

      const { data: row, error } = await admin
        .from("app_sessions")
        .select("refresh_token, user_id, expires_at")
        .eq("id", payload.sid)
        .maybeSingle();

      if (error || !row?.refresh_token || row.user_id !== payload.sub) return null;
      if (new Date(row.expires_at).getTime() < Date.now()) return null;

      const refreshed = await refreshAccessFromRefreshToken(row.refresh_token);
      if (!refreshed) return null;

      if (refreshed.refreshToken !== row.refresh_token) {
        await admin
          .from("app_sessions")
          .update({
            refresh_token: refreshed.refreshToken,
            expires_at: new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000).toISOString(),
          })
          .eq("id", payload.sid);
      }

      return refreshed.accessToken;
    } catch (err) {
      logAuthRouteError("accessToken.v3", err);
      return null;
    }
  }

  return null;
}

export const accessTokenForAppSession = cache(accessTokenForPayloadUncached);

async function refreshTokenForPayload(payload: AppSessionPayload): Promise<string | null> {
  if (payload.v === 1 || payload.v === 2) return payload.rt;
  if (payload.v === 3) {
    try {
      const admin = tryCreateAdminClient();
      if (!admin) return null;
      const { data: row, error } = await admin
        .from("app_sessions")
        .select("refresh_token, user_id, expires_at")
        .eq("id", payload.sid)
        .maybeSingle();
      if (error || !row?.refresh_token || row.user_id !== payload.sub) return null;
      if (new Date(row.expires_at).getTime() < Date.now()) return null;
      return row.refresh_token;
    } catch {
      return null;
    }
  }
  return null;
}

/** Full Supabase session for writing @supabase/ssr auth cookies after login handoff. */
export async function supabaseSessionFromAppPayload(payload: AppSessionPayload): Promise<Session | null> {
  const refreshToken = await refreshTokenForPayload(payload);
  if (!refreshToken) return null;
  const session = await refreshFullSessionFromRefreshToken(refreshToken);
  if (!session) return null;

  if (payload.v === 3) {
    try {
      const admin = tryCreateAdminClient();
      if (admin && session.refresh_token) {
        await admin
          .from("app_sessions")
          .update({
            refresh_token: session.refresh_token,
            expires_at: new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000).toISOString(),
          })
          .eq("id", payload.sid);
      }
    } catch {
      // session still valid for cookies
    }
  }

  return session;
}