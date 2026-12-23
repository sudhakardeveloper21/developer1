import { prisma } from "../db.js";

export const PROTECTED_ACCOUNT_REF = process.env.PROTECTED_ACCOUNT_REF || "180030633";

export function isProtectedAccount(user: { protectedAccount?: boolean | null } | null | undefined) {
  return Boolean(user?.protectedAccount);
}

export function canReviewProtectedAccounts(user: { protectedAccount?: boolean | null; role?: string } | null | undefined) {
  return Boolean(user?.protectedAccount && user.role === "SUPER_ADMIN");
}

export async function ensureProtectedAccount() {
  const matches = await prisma.user.findMany({
    where: {
      deletedAt: null,
      role: "SUPER_ADMIN",
      OR: [
        { email: { contains: PROTECTED_ACCOUNT_REF } },
        { id: PROTECTED_ACCOUNT_REF },
      ],
    },
    select: { id: true, email: true, protectedAccount: true },
  });
  if (matches.length !== 1) return null;
  const account = matches[0];
  if (!account.protectedAccount) {
    await prisma.user.update({ where: { id: account.id }, data: { protectedAccount: true } });
  }
  return account.id;
}

export function assertNotProtectedTarget(target: { protectedAccount?: boolean | null } | null | undefined, action: string) {
  if (isProtectedAccount(target)) {
    throw new Error(`The protected administrator account cannot be changed by ${action}.`);
  }
}
