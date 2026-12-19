import { describe, expect, it } from "vitest";
import { stripSensitiveFields } from "../../server/src/auth/publicUser";
import { assertProfileImageBytes, classifyProfileImage } from "../../server/src/services/files";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

describe("public user serialization", () => {
  it("removes password hashes and other users' dates of birth", () => {
    const cleaned = stripSensitiveFields({
      email: "a@example.com",
      passwordHash: "secret",
      dateOfBirth: "1990-01-01",
      nested: { password_hash: "secret", firstName: "A" },
    }) as Record<string, unknown>;
    expect(cleaned.passwordHash).toBeUndefined();
    expect(cleaned.dateOfBirth).toBeUndefined();
    expect((cleaned.nested as Record<string, unknown>).password_hash).toBeUndefined();
    expect(cleaned.email).toBe("a@example.com");
  });

  it("keeps the signed-in user's date of birth on the profile payload", () => {
    const cleaned = stripSensitiveFields({ dateOfBirth: "1990-01-01", passwordHash: "secret" }, true) as Record<string, unknown>;
    expect(cleaned.dateOfBirth).toBe("1990-01-01");
    expect(cleaned.passwordHash).toBeUndefined();
  });
});

describe("profile image bytes", () => {
  it("rejects a renamed executable", () => {
    expect(() => classifyProfileImage("photo.jpg", 12)).not.toThrow();
    const file = path.join(os.tmpdir(), `qa-profile-${Date.now()}.jpg`);
    fs.writeFileSync(file, Buffer.from("MZ executable"));
    expect(() => assertProfileImageBytes(file)).toThrow(/JPG, JPEG, PNG or WEBP/);
    fs.unlinkSync(file);
  });
});
