import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabasePublicEnv } from "@/lib/env";
import {
  countSupabaseAuthCookiesOnResponse,
  persistSupabaseSessionOnResponse,
} from "@/lib/supabase/persist-session-cookies";
import { authDiag } from "@/lib/auth/diagnostics";

type CookieToSet = { name: string; value: string; options: CookieOptions };

const bodySchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
});

/**
 * After browser verifyOtp, writes the session into HttpOnly cookies via setSession.
 * Tokens are sent in the JSON body so we do not rely on document cookies being ready yet.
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

  let usedBody = false;
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    try {
      const parsed = bodySchema.safeParse(await request.json());
      if (parsed.success) {
        usedBody = true;
        const { error: setError } = await supabase.auth.setSession({
          access_token: parsed.data.access_token,
          refresh_token: parsed.data.refresh_token,
        });
        if (setError) {
          authDiag("establish-session.setSession", {
            code: setError.code,
            message: setError.message,
          });
          return NextResponse.json({ error: "set_session_failed", message: setError.message }, { status: 401 });
        }
      }
    } catch {
      // fall through to cookie-based session
    }
  }

  if (!usedBody) {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (session) {
      const { error: setError } = await supabase.auth.setSession({
        access_token: session.access_token,
        refresh_token: session.refresh_token,
      });
      if (setError) {
        return NextResponse.json({ error: "set_session_failed", message: setError.message }, { status: 401 });
      }
    }
  }

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  authDiag("establish-session", {
    hasUser: Boolean(user),
    usedBody,
    errorCode: error?.code,
    hadAuthCookies: request.cookies.getAll().some((c) => c.name.includes("-auth-token")),
    responseCookieCount: response.cookies.getAll().length,
  });

  if (!user) {
    return NextResponse.json(
      { error: "no_session", message: "Complete OTP verification before continuing." },
      { status: 401 },
    );
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();
  if (session && env.ok && countSupabaseAuthCookiesOnResponse(response) === 0) {
    persistSupabaseSessionOnResponse(response, env.url, session);
  }

  return response;
}