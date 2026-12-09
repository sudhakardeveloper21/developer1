import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSupabasePublicEnv } from "@/lib/env";
import { safeRedirectPathAfterLogin } from "@/lib/auth/routing";
import { ensureDemoPortalProfile } from "@/lib/auth/ensure-demo-portal-profile";
import { authDiag } from "@/lib/auth/diagnostics";
import type { AppRole } from "@/lib/constants/roles";

type CookieToSet = { name: string; value: string; options: CookieOptions };

const bodySchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
});

function loginUrl(request: NextRequest, error: string, next?: string | null) {
  const url = request.nextUrl.clone();
  url.pathname = "/login";
  const params = new URLSearchParams();
  params.set("error", error);
  if (next?.startsWith("/") && !next.startsWith("//")) params.set("next", next);
  url.search = params.toString();
  return url;
}

function redirectWithCookies(
  request: NextRequest,
  pathOrUrl: URL,
  cookiesToSet: CookieToSet[],
): NextResponse {
  const response = NextResponse.redirect(pathOrUrl, 303);
  cookiesToSet.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });
  return response;
}

async function resolveRole(
  supabase: SupabaseClient,
  userId: string,
  email: string,
): Promise<{ ok: true; role: AppRole } | { ok: false; reason: string }> {
  const { data: profile, error } = await supabase
    .from("users")
    .select("id, role, is_active")
    .eq("id", userId)
    .maybeSingle();

  if (error) {
    return { ok: false, reason: "profile_access" };
  }

  if (profile?.id) {
    if (profile.is_active === false) return { ok: false, reason: "profile_inactive" };
    return { ok: true, role: profile.role as AppRole };
  }

  const linked = await ensureDemoPortalProfile(userId, email);
  if (linked) {
    const retry = await supabase
      .from("users")
      .select("id, role, is_active")
      .eq("id", userId)
      .maybeSingle();
    if (retry.data?.id && retry.data.is_active !== false) {
      return { ok: true, role: retry.data.role as AppRole };
    }
  }

  return { ok: false, reason: "profile_missing" };
}

async function readTokenBody(request: NextRequest) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return bodySchema.safeParse(await request.json());
  }
  if (
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data")
  ) {
    const form = await request.formData();
    return bodySchema.safeParse({
      access_token: form.get("access_token"),
      refresh_token: form.get("refresh_token"),
    });
  }
  return bodySchema.safeParse(null);
}

/** OTP bridge: set HttpOnly cookies and redirect in one response. */
export async function POST(request: NextRequest) {
  const env = getSupabasePublicEnv();
  if (!env.ok) {
    return NextResponse.json({ error: "configuration" }, { status: 503 });
  }

  const parsed = await readTokenBody(request);
  if (!parsed.success) {
    return NextResponse.json({ error: "invalid_body" }, { status: 400 });
  }

  const next = request.nextUrl.searchParams.get("next");
  const pendingCookies: CookieToSet[] = [];

  const supabase = createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        pendingCookies.push(...cookiesToSet);
      },
    },
  });

  const { error: setError } = await supabase.auth.setSession({
    access_token: parsed.data.access_token,
    refresh_token: parsed.data.refresh_token,
  });

  if (setError) {
    authDiag("complete-sign-in.setSession", { message: setError.message, code: setError.code });
    return redirectWithCookies(request, loginUrl(request, "session_invalid", next), pendingCookies);
  }

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (!user) {
    authDiag("complete-sign-in.noUser", { message: userError?.message, code: userError?.code });
    return redirectWithCookies(request, loginUrl(request, "session_invalid", next), pendingCookies);
  }

  const roleResult = await resolveRole(supabase, user.id, user.email ?? "");
  if (!roleResult.ok) {
    return redirectWithCookies(request, loginUrl(request, roleResult.reason, next), pendingCookies);
  }

  const path = safeRedirectPathAfterLogin(next ?? undefined, roleResult.role);
  authDiag("complete-sign-in.ok", {
    path,
    role: roleResult.role,
    cookieCount: pendingCookies.length,
  });

  return redirectWithCookies(request, new URL(path, request.url), pendingCookies);
}