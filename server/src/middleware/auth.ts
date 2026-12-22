import type { NextFunction, Request, Response } from "express";
import { prisma } from "../db.js";
import { hasPermission, type Role } from "../auth/permissions.js";
import type { AuthedRequest, CurrentUser } from "../types.js";

declare module "express-session" {
  interface SessionData {
    userId?: string;
    csrfToken?: string;
    otpChallengeId?: string;
    passwordResetGrantId?: string;
  }
}

export async function loadUser(req: Request, _res: Response, next: NextFunction) {
  if (!req.session.userId) {
    next();
    return;
  }
  const user = await prisma.user.findUnique({
    where: { id: req.session.userId },
    include: { clientProfile: true, employeeProfile: true, administratorProfile: true },
  });
  if (!user || !user.isActive || user.accountStatus !== "ACTIVE" || user.deletedAt) {
    req.session.userId = undefined;
    next();
    return;
  }
  (req as AuthedRequest).currentUser = user;
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  if (!(req as AuthedRequest).currentUser) {
    res.status(401).json({ error: "Sign in required." });
    return;
  }
  next();
}

export function requirePermission(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthedRequest).currentUser;
    if (!user || !hasPermission(user.role as Role, permission)) {
      res.status(403).json({ error: "You do not have permission for this action." });
      return;
    }
    next();
  };
}

export function requireCsrf(req: Request, res: Response, next: NextFunction) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }
  const token = req.get("x-csrf-token");
  if (!token || token !== req.session.csrfToken) {
    res.status(403).json({ error: "Invalid CSRF token." });
    return;
  }
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    const user = (req as AuthedRequest).currentUser as CurrentUser | undefined;
    if (!user || !roles.includes(user.role as Role)) {
      res.status(403).json({ error: "You do not have permission for this action." });
      return;
    }
    next();
  };
}
