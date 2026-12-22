import { describe, expect, it } from "vitest";
import { applyDeletedLabels } from "../../server/src/auth/deletedDisplay";

describe("deleted display labels", () => {
  it("shows Deleted for a linked client and assigned employee", () => {
    const labeled = applyDeletedLabels({
      client: { publicId: "CLT-0001", companyName: "Coastal Bakes", accountStatus: "deleted" },
      assignedEmployee: {
        publicId: "EMP-0001",
        employmentStatus: "deleted",
        user: { email: "old@example.com", firstName: "Asha", lastName: "Rao", role: "PRODUCER", deletedAt: "2026-12-21T00:00:00.000Z" },
      },
    }) as {
      client: { companyName: string };
      assignedEmployee: { user: { firstName: string; lastName: string; email: string } };
    };
    expect(labeled.client.companyName).toBe("Deleted");
    expect(labeled.assignedEmployee.user.firstName).toBe("Deleted");
    expect(labeled.assignedEmployee.user.lastName).toBe("");
    expect(labeled.assignedEmployee.user.email).toBe("");
  });
});
