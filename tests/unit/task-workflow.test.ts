import { describe, expect, it } from "vitest";
import { canAdminTransition, canEmployeeTransition, clientVisibleStatus } from "../../server/src/services/taskWorkflow";
import { classifyUpload } from "../../server/src/services/files";

describe("task workflow", () => {
  it("lets employees start, produce and submit for quality check", () => {
    expect(canEmployeeTransition("assigned", "in_progress")).toBe(true);
    expect(canEmployeeTransition("in_progress", "in_production")).toBe(true);
    expect(canEmployeeTransition("in_production", "quality_check")).toBe(true);
    expect(canEmployeeTransition("in_production", "submitted_to_client")).toBe(false);
  });

  it("lets admin approve or reject quality submissions", () => {
    expect(canAdminTransition("quality_check", "submitted_to_client")).toBe(true);
    expect(canAdminTransition("quality_check", "rejected")).toBe(true);
  });

  it("shows quality check and correction states to the client", () => {
    expect(clientVisibleStatus("quality_check")).toBe("quality_check");
    expect(clientVisibleStatus("review")).toBe("quality_check");
    expect(clientVisibleStatus("rejected")).toBe("rejected");
    expect(clientVisibleStatus("submitted_to_client")).toBe("submitted_to_client");
  });

  it("allows zip requirement files", () => {
    expect(classifyUpload("brief.zip", 1024)).toBe("document");
  });
});
