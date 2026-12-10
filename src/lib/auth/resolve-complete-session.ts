import { decodeAppSession, type AppSessionPayload } from "@/lib/auth/app-session-core";
import { verifyLoginHandoff } from "@/lib/auth/login-handoff";
import { tryCreateAdminClient } from "@/lib/supabase/admin";

export type CompleteSessionQuery = {
  cc?: string | null;
  sid?: string | null;
  exp?: string | null;
  sig?: string | null;
};

export function safeNextPath(next: string | null | undefined): string {
  if (next?.startsWith("/") && !next.startsWith("//")) return next;
  return "/crm";
}

async function payloadFromHandoff(
  sid: string,
  exp: number,
  sig: string,
): Promise<AppSessionPayload | null> {
  if (!verifyLoginHandoff(sid, exp, sig)) return null;
  const admin = tryCreateAdminClient();
  if (!admin) return null;

  const { data: row, error } = await admin
    .from("app_sessions")
    .select("user_id, expires_at")
    .eq("id", sid)
    .maybeSingle();

  if (error || !row?.user_id) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;

  return { v: 3, sid, sub: row.user_id, exp };
}

/** Resolve signed session payload from /auth/complete query (cc token or sid handoff). */
export async function resolveCompleteSession(
  query: CompleteSessionQuery,
): Promise<AppSessionPayload | null> {
  const cc = query.cc?.trim() ?? "";
  let payload = decodeAppSession(cc);
  if (payload) return payload;

  const sid = query.sid?.trim();
  const sig = query.sig?.trim();
  const exp = Number(query.exp);
  if (sid && sig && Number.isFinite(exp)) {
    payload = await payloadFromHandoff(sid, exp, sig);
    if (payload) return payload;
  }

  return null;
}