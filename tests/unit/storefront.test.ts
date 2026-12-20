import { describe, expect, it } from "vitest";
import { fictionalEmail } from "../../server/src/services/mail";

describe("storefront routing inputs", () => {
  it("treats demo-domain addresses as demo traffic", () => {
    expect(fictionalEmail("qa.owner@demo.contentclub.example")).toBe(true);
    expect(fictionalEmail("owner@example.com")).toBe(true);
  });

  it("treats a real customer address as business traffic", () => {
    expect(fictionalEmail("client@brandstudio.in")).toBe(false);
  });
});
