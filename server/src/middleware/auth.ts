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
    mfaVerified?: boolean;
    authenticatedAt?: number;
    lastSeenAt?: number;
  }
}

const IDLE_TIMEOUT_MS = 30 * 60 * 1000;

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
  const lastSeen = req.session.lastSeenAt || req.session.authenticatedAt || 0;
  if (lastSeen && Date.now() - lastSeen > IDLE_TIMEOUT_MS) {
    req.session.userId = undefined;
    req.session.mfaVerified = undefined;
    next();
    return;
  }
  req.session.lastSeenAt = Date.now();
  (req as AuthedRequest).currentUser = user;
  next();
}

export function requireMfa(req: Request, res: Response, next: NextFunction) {
  const user = (req as AuthedRequest).currentUser;
  if (!user) {
    res.status(401).json({ error: "Sign in required." });
    return;
  }
  if ((user.role === "SUPER_ADMIN" || user.protectedAccount) && !req.session.mfaVerified) {
    res.status(403).json({ error: "Multi-factor authentication required.", mfaRequired: true, mfaEnrollmentRequired: !user.mfaEnabled });
    return;
  }
  next();
}

export function requireRecentAuth(req: Request, res: Response, next: NextFunction) {
  const authenticatedAt = req.session.authenticatedAt || 0;
  if (!authenticatedAt || Date.now() - authenticatedAt > 15 * 60 * 1000) {
    res.status(403).json({ error: "Sign in again to continue with this sensitive action." });
    return;
  }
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
