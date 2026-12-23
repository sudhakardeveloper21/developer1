import { Router } from "express";
import { prisma } from "../db.js";
import { requireAuth, requireMfa } from "../middleware/auth.js";
import { currentUser } from "../types.js";
import { canReviewProtectedAccounts } from "../security/protectedAccount.js";

export const securityRouter = Router();
securityRouter.use(requireAuth, requireMfa);

securityRouter.get("/protected-accounts", async (req, res) => {
  const user = currentUser(req);
  if (!canReviewProtectedAccounts(user)) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const rows = await prisma.user.findMany({
    where: { protectedAccount: true, deletedAt: null },
    select: { id: true, email: true, firstName: true, lastName: true, role: true, accountStatus: true, mfaEnabled: true, lastLoginAt: true },
  });
  res.json({ rows });
});

securityRouter.get("/audit", async (req, res) => {
  const user = currentUser(req);
  if (!canReviewProtectedAccounts(user)) {
    res.status(404).json({ error: "Not found." });
    return;
  }
  const rows = await prisma.securityAuditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  res.json({ rows });
});
