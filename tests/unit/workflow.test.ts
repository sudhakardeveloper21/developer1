import { describe, expect, it } from "vitest";
import { permittedOrderStages } from "../../server/src/services/workflow";
import { csvBytes } from "../../server/src/reports/export";
import { hasPermission, portalForRole } from "../../server/src/auth/permissions";
import { classifyUpload } from "../../server/src/services/files";

describe("workflow", () => {
  it("lets producers move production work forward", () => {
    expect(permittedOrderStages("PRODUCER", "assigned")).toEqual(["production"]);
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

  it("keeps quality analysts off client management", () => {
    expect(hasPermission("QUALITY_ANALYST", "client.manage")).toBe(false);
    expect(hasPermission("SALES_EXECUTIVE", "order.manage")).toBe(true);
  });

  it("enforces the Django permission matrix for all seven roles", () => {
    expect(hasPermission("SUPER_ADMIN", "admin.manage")).toBe(true);
    expect(hasPermission("STUDIO_MANAGER", "employee.manage")).toBe(true);
    expect(hasPermission("STUDIO_MANAGER", "admin.manage")).toBe(false);
    expect(hasPermission("SALES_EXECUTIVE", "task.manage")).toBe(false);
    expect(hasPermission("ACCOUNT_MANAGER", "task.manage")).toBe(true);
    expect(hasPermission("PRODUCER", "order.view_assigned")).toBe(true);
    expect(hasPermission("CLIENT", "client.view_own")).toBe(true);
    expect(hasPermission("CLIENT", "order.manage")).toBe(false);
  });
});

describe("uploads", () => {
  it("rejects executable files", () => {
    expect(() => classifyUpload("payload.exe", 100)).toThrow(/not allowed/);
  });
});
