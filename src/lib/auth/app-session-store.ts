import { randomUUID } from "crypto";
import { createClient } from "@supabase/supabase-js";
import type { Session } from "@supabase/supabase-js";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { getSupabasePublicEnv } from "@/lib/env";
import type { AppSessionPayload } from "@/lib/auth/app-session-core";
import { packAppSession } from "@/lib/auth/app-session-core";

const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 7;

/** Persist refresh token server-side; cookie carries only signed session id (v3). */
export async function persistServerAppSession(session: Session): Promise<AppSessionPayload> {
  const sid = randomUUID();
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC;
  const expiresAt = new Date(exp * 1000).toISOString();

  const admin = createAdminClient();
  const { error } = await admin.from("app_sessions").insert({
    id: sid,
    user_id: session.user.id,
    refresh_token: session.refresh_token,
    expires_at: expiresAt,
  });

  if (error) {
    // Table missing or env issue — fall back to v1 inline tokens in cookie.
    return packAppSession(session);
  }

  return { v: 3, sid, sub: session.user.id, exp };
}

export async function revokeServerAppSession(sid: string): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("app_sessions").delete().eq("id", sid);
  } catch {
    // ignore
  }
}

async function accessTokenForPayloadUncached(payload: AppSessionPayload): Promise<string | null> {
  if (payload.v === 1) {
    return payload.at;
  }

  const env = getSupabasePublicEnv();
  if (!env.ok) return null;

  let refreshToken: string | null = null;
  try {
    const admin = createAdminClient();
    const { data: row, error } = await admin
      .from("app_sessions")
      .select("refresh_token, user_id, expires_at")
      .eq("id", payload.sid)
      .maybeSingle();

    if (error || !row?.refresh_token || row.user_id !== payload.sub) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) return null;
    refreshToken = row.refresh_token;
  } catch {
    return null;
  }

  const supabase = createClient(env.url, env.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  if (!refreshToken) return null;

  const { data, error: refreshError } = await supabase.auth.refreshSession({
    refresh_token: refreshToken,
  });

  if (refreshError || !data.session?.access_token) return null;
  return data.session.access_token;
}

export const accessTokenForAppSession = cache(accessTokenForPayloadUncached);