import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { getSupabasePublicEnv } from "@/lib/env";
import { authDiag } from "@/lib/auth/diagnostics";

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * After browser verifyOtp, copies the auth session from request cookies into
 * HttpOnly response cookies the server/middleware use on navigation.
 */
export async function POST(request: NextRequest) {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    return NextResponse.json({ error: "configuration" }, { status: 503 });
  }

  const response = NextResponse.json({ ok: true });

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session) {
    await supabase.auth.setSession({
      access_token: session.access_token,
      refresh_token: session.refresh_token,
    });
  }

  let {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (!user && session) {
    await supabase.auth.refreshSession();
    ({
      data: { user },
      error,
    } = await supabase.auth.getUser());
  }

  authDiag("establish-session", {
    hasUser: Boolean(user),
    errorCode: error?.code,
    hadAuthCookies: request.cookies.getAll().some((c) => c.name.includes("-auth-token")),
  });

  if (!user) {
    return NextResponse.json(
      { error: "no_session", message: "Complete OTP verification before continuing." },
      { status: 401 },
    );
  }

  return response;
}