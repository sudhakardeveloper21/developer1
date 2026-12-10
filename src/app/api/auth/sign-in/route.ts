import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  authAbsoluteUrl,
  resolveAppUrlForAuth,
  getSessionSigningSecret,
  isAppUrlMisconfigured,
} from "@/lib/env";
import { createAuthApiClient } from "@/lib/supabase/auth-api";
import { finishLoginWithSession } from "@/lib/auth/finish-login";
import { authConfigurationResponse, logAuthRouteError } from "@/lib/auth/auth-route-error";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  next: z.string().optional(),
  redirect: z.union([z.boolean(), z.literal("1"), z.literal("0")]).optional(),
});

async function parseBody(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return request.json();
  }
  const form = await request.formData();
  return {
    email: form.get("email"),
    password: form.get("password"),
    next: form.get("next"),
    redirect: form.get("redirect") === "1",
  };
}

export async function POST(request: NextRequest) {
  const appBase = resolveAppUrlForAuth(request.nextUrl.host, request.nextUrl.origin);

  try {
    const parsed = schema.safeParse(await parseBody(request));
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email or password" }, { status: 400 });
    }

    if (!getSessionSigningSecret()) {
      return authConfigurationResponse(
        "sign-in",
        "session_secret_missing",
        "Set SESSION_SECRET on the server.",
      );
    }

    if (isAppUrlMisconfigured()) {
      return authConfigurationResponse(
        "sign-in",
        "app_url_invalid",
        "Set NEXT_PUBLIC_APP_URL to your public site URL (https://your-domain.com).",
      );
    }

    const next =
      typeof parsed.data.next === "string" && parsed.data.next.startsWith("/")
        ? parsed.data.next
        : undefined;
    const useRedirect = parsed.data.redirect === true || parsed.data.redirect === "1";

    const supabase = createAuthApiClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email.trim().toLowerCase(),
      password: parsed.data.password,
    });

    if (error) {
      if (useRedirect) {
        const login = authAbsoluteUrl(appBase, "/login");
        login.searchParams.set("error", "auth");
        if (next) login.searchParams.set("next", next);
        return NextResponse.redirect(login, 303);
      }
      return NextResponse.json({ error: error.message }, { status: 401 });
    }

    if (!data.session) {
      return NextResponse.json({ error: "no_session" }, { status: 401 });
    }

    if (!useRedirect) {
      return NextResponse.json({ ok: true });
    }

    return await finishLoginWithSession(data.session, next ?? null, appBase, "html");
  } catch (err) {
    logAuthRouteError("sign-in", err);
    return NextResponse.json({ error: "server_error", code: "sign_in_unhandled" }, { status: 500 });
  }
}