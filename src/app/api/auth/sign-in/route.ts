import { NextResponse } from "next/server";
import { z } from "zod";
import {
  authUserCookieOptions,
  isTrustedUserId,
  AUTH_USER_ID_COOKIE,
} from "@/lib/auth/middleware-user";
import { createRouteHandlerClient } from "@/lib/supabase/route-handler";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid email or password" }, { status: 400 });
  }

  const response = NextResponse.json({ ok: true });
  try {
    const supabase = await createRouteHandlerClient(response);
    const { data, error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email.trim().toLowerCase(),
      password: parsed.data.password,
    });
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    const userId = data.user?.id;
    if (isTrustedUserId(userId)) {
      const secure = new URL(request.url).protocol === "https:";
      response.cookies.set(AUTH_USER_ID_COOKIE, userId, authUserCookieOptions(secure));
    }
    return response;
  } catch {
    return NextResponse.json({ error: "Sign-in service unavailable" }, { status: 503 });
  }
}