import { prisma } from "../db.js";

export async function resolveEmployeeAssignment(
  organizationId: string,
  departmentId?: string | null,
  jobRoleId?: string | null,
) {
  const nextDepartmentId = departmentId || null;
  const nextJobRoleId = jobRoleId || null;
  if (!nextDepartmentId && !nextJobRoleId) {
    return { departmentId: null, jobRoleId: null, department: "", designation: "" };
  }

  let department = nextDepartmentId
    ? await prisma.department.findFirst({ where: { id: nextDepartmentId, organizationId } })
    : null;
  const jobRole = nextJobRoleId
    ? await prisma.jobRole.findFirst({ where: { id: nextJobRoleId, organizationId }, include: { department: true } })
    : null;

  if (nextDepartmentId && !department) throw new Error("Select a department in this organization.");
  if (nextJobRoleId && !jobRole) throw new Error("Select a job role in this organization.");
  if (jobRole && department && jobRole.departmentId !== department.id) {
    throw new Error("Select a job role that belongs to the chosen department.");
  }
  if (jobRole && !department) department = jobRole.department;
  if (department && department.status !== "active") throw new Error("Select an active department.");
  if (jobRole && jobRole.status !== "active") throw new Error("Select an active job role.");

  return {
    departmentId: department?.id || null,
    jobRoleId: jobRole?.id || null,
    department: department?.name || "",
    designation: jobRole?.name || "",
  };
}
