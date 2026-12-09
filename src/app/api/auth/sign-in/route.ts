import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getAppUrl, getSupabasePublicEnv } from "@/lib/env";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";
import {
  countSupabaseAuthCookiesOnResponse,
  persistSupabaseSessionOnResponse,
} from "@/lib/supabase/persist-session-cookies";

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
  const parsed = schema.safeParse(await parseBody(request));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 400 });
  }

  const baseUrl = new URL(getAppUrl());
  const sessionParams = new URLSearchParams();
  const next = parsed.data.next;
  if (typeof next === "string" && next.startsWith("/") && !next.startsWith("//")) {
    sessionParams.set("next", next);
  }
  const sessionPath = sessionParams.toString()
    ? `/api/auth/session-redirect?${sessionParams}`
    : "/api/auth/session-redirect";
  const useRedirect = parsed.data.redirect === true || parsed.data.redirect === "1";

  const response = useRedirect
    ? NextResponse.redirect(new URL(sessionPath, baseUrl), 303)
    : NextResponse.json({ ok: true });

  try {
    const supabase = createRouteHandlerClient(request, response);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email.trim().toLowerCase(),
      password: parsed.data.password,
    });
    const env = getSupabasePublicEnv();
    if (!error && data.session && env.ok) {
      persistSupabaseSessionOnResponse(response, env.url, data.session);
    }
    if (error) {
      if (useRedirect) {
        const login = new URL("/login", baseUrl);
        login.searchParams.set("error", "auth");
        if (next?.startsWith("/")) login.searchParams.set("next", next);
        return NextResponse.redirect(login, 303);
      }
      return NextResponse.json({ error: error.message }, { status: 401 });
    }

    if (
      useRedirect &&
      data.session &&
      env.ok &&
      countSupabaseAuthCookiesOnResponse(response) === 0
    ) {
      persistSupabaseSessionOnResponse(response, env.url, data.session);
    }

    return response;
  } catch {
    return NextResponse.json({ error: "Sign-in service unavailable" }, { status: 503 });
  }
}