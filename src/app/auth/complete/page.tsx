import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { APP_SESSION_COOKIE } from "@/lib/auth/app-session-cookie";
import {
  cookieOptions,
  decodeAppSession,
  encodeAppSession,
  type AppSessionPayload,
} from "@/lib/auth/app-session-core";
import { verifyLoginHandoff } from "@/lib/auth/login-handoff";
import { tryCreateAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

type PageProps = {
  searchParams: Promise<{
    cc?: string;
    sid?: string;
    exp?: string;
    sig?: string;
    next?: string;
  }>;
};

function safeNext(next: string | undefined): string {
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

/** Set cc_session via Server Component cookies() — survives some CDN/proxy Set-Cookie quirks. */
export default async function AuthCompletePage({ searchParams }: PageProps) {
  const sp = await searchParams;
  const next = safeNext(sp.next);

  let token = sp.cc?.trim() ?? "";
  let payload = decodeAppSession(token);

  if (!payload && sp.sid && sp.exp && sp.sig) {
    const exp = Number(sp.exp);
    payload = await payloadFromHandoff(sp.sid.trim(), exp, sp.sig.trim());
    if (payload) token = encodeAppSession(payload);
  }

  if (!payload || !token) {
    redirect("/login?error=session_invalid");
  }

  const opts = cookieOptions();
  const store = await cookies();
  store.set(APP_SESSION_COOKIE, token, {
    path: opts.path,
    httpOnly: opts.httpOnly,
    secure: opts.secure,
    sameSite: opts.sameSite,
    maxAge: opts.maxAge,
  });

  redirect(next);
}