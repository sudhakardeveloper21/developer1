const EMPLOYEE_ROLES = ["STUDIO_MANAGER", "SALES_EXECUTIVE", "ACCOUNT_MANAGER", "PRODUCER", "QUALITY_ANALYST"];

export function displayRole(role: string) {
  if (EMPLOYEE_ROLES.includes(role)) return "Team";
  if (role === "SUPER_ADMIN") return "Admin";
  return role.replace(/_/g, " ");
}
