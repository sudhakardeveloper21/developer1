import type { AppRole } from "@/lib/constants/roles";

/** Department choices when Super Admin registers staff (maps to CRM access). */
export const STAFF_DEPARTMENT_OPTIONS: { id: string; label: string; appRole: AppRole }[] = [
  { id: "producer", label: "Developer / Designer", appRole: "producer" },
  { id: "sales_executive", label: "Digital marketing", appRole: "sales_executive" },
  { id: "quality_analyst", label: "Quality analyst", appRole: "quality_analyst" },
];

export function isStaffDepartmentId(id: string): boolean {
  return STAFF_DEPARTMENT_OPTIONS.some((d) => d.id === id);
}