import { describe, expect, it } from "vitest";
import { hashPassword, needsRehash, verifyPassword } from "../../server/src/auth/passwords";
import { hasPermission, portalForRole } from "../../server/src/auth/permissions";

describe("passwords", () => {
  it("hashes and verifies bcrypt passwords", async () => {
    const stored = await hashPassword("CorrectHorse1");
    expect(await verifyPassword("CorrectHorse1", stored)).toBe(true);
    expect(await verifyPassword("wrong", stored)).toBe(false);
  });

  it("flags Django hashes for rehash", () => {
    expect(needsRehash("pbkdf2_sha256$1$salt$hash")).toBe(true);
  });
});

describe("permissions", () => {
  it("keeps clients out of admin permissions", () => {
    expect(hasPermission("CLIENT", "client.manage")).toBe(false);
    expect(portalForRole("CLIENT")).toBe("/client");
    expect(portalForRole("PRODUCER")).toBe("/employee");
  });
});
