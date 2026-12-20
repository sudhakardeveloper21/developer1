import { afterEach, describe, expect, it } from "vitest";
import { assertRuntimeSecrets, env } from "../../server/src/config/env";

const original = { ...process.env };

afterEach(() => {
  process.env = { ...original };
});

describe("runtime secrets", () => {
  it("rejects the exposed placeholder MySQL password", () => {
    process.env.DB_PASSWORD = "content_club_password";
    process.env.DB_USER = "content_club_user";
    process.env.SESSION_SECRET = "x".repeat(32);
    expect(() => assertRuntimeSecrets()).toThrow(/placeholder/i);
  });

  it("rejects the MySQL root account", () => {
    process.env.DB_PASSWORD = "a-real-looking-password";
    process.env.DB_USER = "root";
    process.env.SESSION_SECRET = "x".repeat(32);
    expect(() => assertRuntimeSecrets()).toThrow(/root/i);
  });

  it("keeps a usable application URL", () => {
    expect(env.appUrl.startsWith("http://") || env.appUrl.startsWith("https://")).toBe(true);
  });
});
