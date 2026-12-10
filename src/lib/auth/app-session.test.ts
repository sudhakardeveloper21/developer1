import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { decodeAppSession, encodeAppSession, packAppSession } from "@/lib/auth/app-session-core";
import type { Session } from "@supabase/supabase-js";

const session = {
  access_token: "access-test-token",
  refresh_token: "refresh-test-token",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + 3600,
  token_type: "bearer",
  user: {
    id: "5742d159-047a-49a3-9b5d-88be4ef3bb8a",
    email: "test@example.com",
    app_metadata: {},
    user_metadata: {},
    aud: "authenticated",
    created_at: new Date().toISOString(),
  },
} satisfies Session;

describe("app-session", () => {
  const prev = process.env.SESSION_SECRET;

  beforeEach(() => {
    process.env.SESSION_SECRET = "test-secret-for-unit-tests";
  });

  afterEach(() => {
    if (prev === undefined) delete process.env.SESSION_SECRET;
    else process.env.SESSION_SECRET = prev;
  });

  it("round-trips compact v2 session payload", () => {
    const packed = packAppSession(session);
    expect(packed.v).toBe(2);
    const token = encodeAppSession(packed);
    expect(token.length).toBeLessThan(1200);
    const decoded = decodeAppSession(token);
    expect(decoded?.sub).toBe(session.user.id);
    if (decoded?.v === 2) expect(decoded.rt).toBe(session.refresh_token);
  });

  it("round-trips compact v3 session id payload", () => {
    const packed = {
      v: 3 as const,
      sid: "550e8400-e29b-41d4-a716-446655440000",
      sub: session.user.id,
      exp: Math.floor(Date.now() / 1000) + 3600,
    };
    const token = encodeAppSession(packed);
    expect(token.length).toBeLessThan(600);
    const decoded = decodeAppSession(token);
    expect(decoded?.v).toBe(3);
    if (decoded?.v === 3) expect(decoded.sid).toBe(packed.sid);
  });
});