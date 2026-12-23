import { prisma } from "../db.js";
import { publicUserSelect } from "../auth/publicUser.js";

export async function listAssignableEmployees(organizationId: string) {
  const rows = await prisma.employeeProfile.findMany({
    where: {
      organizationId,
      employmentStatus: "active",
      user: { isActive: true, accountStatus: "ACTIVE", deletedAt: null },
    },
    include: { user: { select: publicUserSelect } },
    orderBy: { publicId: "asc" },
  });
  return rows.map((row) => ({
    id: row.id,
    publicId: row.publicId,
    name: `${row.user.firstName} ${row.user.lastName}`.trim() || row.user.email,
    role: row.user.role,
    email: row.user.email,
    designation: row.designation,
    user: {
      email: row.user.email,
      firstName: row.user.firstName,
      lastName: row.user.lastName,
      role: row.user.role,
      accountStatus: row.user.accountStatus,
    },
  }));
}

export async function listAssignableQaAdmins(organizationId: string) {
  const rows = await prisma.administratorProfile.findMany({
    where: {
      organizationId,
      user: { role: "SUPER_ADMIN", isActive: true, accountStatus: "ACTIVE", deletedAt: null },
    },
    include: { user: { select: publicUserSelect } },
    orderBy: { user: { firstName: "asc" } },
  });
  return rows.map((row) => ({
    id: row.id,
    name: `${row.user.firstName} ${row.user.lastName}`.trim() || row.user.email,
    role: "Admin",
    email: row.user.email,
    userId: row.userId,
  }));
}

export async function requireAssignableQaAdmin(organizationId: string, administratorId: string) {
  const admin = await prisma.administratorProfile.findFirst({
    where: {
      id: administratorId,
      organizationId,
      user: { role: "SUPER_ADMIN", isActive: true, accountStatus: "ACTIVE", deletedAt: null },
    },
    include: { user: { select: publicUserSelect } },
  });
  if (!admin) throw new Error("Quality check can only be an administrator.");
  return admin;
}

export async function requireAssignableEmployee(organizationId: string, employeeId: string) {
  const employee = await prisma.employeeProfile.findFirst({
    where: {
      id: employeeId,
      organizationId,
      employmentStatus: "active",
      user: { isActive: true, accountStatus: "ACTIVE", deletedAt: null },
    },
    include: { user: { select: publicUserSelect } },
  });
  if (!employee) throw new Error("Select an eligible active employee in this organization.");
  return employee;
}
