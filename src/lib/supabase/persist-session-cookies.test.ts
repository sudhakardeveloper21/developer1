import { describe, expect, it } from "vitest";
import { NextResponse } from "next/server";
import {
  countSupabaseAuthCookiesOnResponse,
  persistSupabaseSessionOnResponse,
  supabaseAuthStorageKey,
} from "@/lib/supabase/persist-session-cookies";

describe("persistSupabaseSessionOnResponse", () => {
  const url = "https://frkldkhdfrrbimqkbqja.supabase.co";

  it("sets chunked auth-token cookies on the response", () => {
    const response = NextResponse.json({ ok: true });
    const key = supabaseAuthStorageKey(url);

    persistSupabaseSessionOnResponse(response, url, {
      access_token: "at-test",
      refresh_token: "rt-test",
      expires_in: 3600,
      expires_at: Math.floor(Date.now() / 1000) + 3600,
      token_type: "bearer",
      user: {
        id: "5742d159-047a-49a3-9b5d-88be4ef3bb8a",
        email: "user@example.com",
        app_metadata: {},
        user_metadata: {},
        aud: "authenticated",
        created_at: new Date().toISOString(),
      },
    });

    const names = response.cookies.getAll().map((c) => c.name);
    expect(names.some((n) => n === key || n.startsWith(`${key}.`))).toBe(true);
    expect(countSupabaseAuthCookiesOnResponse(response)).toBeGreaterThan(0);
  });
});