import { describe, expect, it } from "vitest";
import { permittedOrderStages } from "../../server/src/services/workflow";
import { csvBytes } from "../../server/src/reports/export";
import { hasPermission, portalForRole } from "../../server/src/auth/permissions";
import { classifyUpload } from "../../server/src/services/files";

describe("workflow", () => {
  it("lets every employee move production work forward", () => {
    expect(permittedOrderStages("PRODUCER", "assigned")).toEqual(["production", "requirements_review"]);
    expect(permittedOrderStages("QUALITY_ANALYST", "assigned")).toEqual(["production", "requirements_review"]);
  });

  it("blocks clients from assigning production", () => {
    expect(permittedOrderStages("CLIENT", "assigned")).toEqual([]);
  });
});

describe("reports", () => {
  it("writes a CSV statement from live report rows", () => {
    const csv = csvBytes({
      title: "Payment statement",
      owner: "Coastal",
      period: "start to today",
      demo: false,
      rows: [{ id: "PAY-0001", name: "Manual", status: "paid", date: "2026-12-01", amount: "100.00", received: "100.00", outstanding: "0.00" }],
      totals: { records: 1, billed: "100.00", received: "100.00", outstanding: "0.00" },
    }).toString("utf8");
    expect(csv).toContain("PAY-0001");
    expect(csv).toContain("Payment statement");
  });
});

describe("roles", () => {
  it("routes all seven roles to the correct portal", () => {
    expect(portalForRole("SUPER_ADMIN")).toBe("/admin");
    expect(portalForRole("STUDIO_MANAGER")).toBe("/employee");
    expect(portalForRole("SALES_EXECUTIVE")).toBe("/employee");
    expect(portalForRole("ACCOUNT_MANAGER")).toBe("/employee");
    expect(portalForRole("PRODUCER")).toBe("/employee");
    expect(portalForRole("QUALITY_ANALYST")).toBe("/employee");
    expect(portalForRole("CLIENT")).toBe("/client");
  });

  it("keeps every team member on assigned work only", () => {
    for (const role of ["STUDIO_MANAGER", "SALES_EXECUTIVE", "ACCOUNT_MANAGER", "PRODUCER", "QUALITY_ANALYST"] as const) {
      expect(hasPermission(role, "order.view_assigned")).toBe(true);
      expect(hasPermission(role, "client.manage")).toBe(false);
      expect(hasPermission(role, "order.manage")).toBe(false);
      expect(hasPermission(role, "task.manage")).toBe(false);
      expect(hasPermission(role, "employee.manage")).toBe(false);
      expect(hasPermission(role, "admin.manage")).toBe(false);
    }
  });

  it("keeps Super Admin and client permissions distinct", () => {
    expect(hasPermission("SUPER_ADMIN", "admin.manage")).toBe(true);
    expect(hasPermission("STUDIO_MANAGER", "admin.manage")).toBe(false);
    expect(hasPermission("CLIENT", "client.view_own")).toBe(true);
    expect(hasPermission("CLIENT", "order.manage")).toBe(false);
  });
});

describe("uploads", () => {
  it("rejects executable files", () => {
    expect(() => classifyUpload("payload.exe", 100)).toThrow(/not allowed/);
  });
});
