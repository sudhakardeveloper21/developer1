import type { Prisma } from "@prisma/client";
import type { Request } from "express";

export type CurrentUser = Prisma.UserGetPayload<{
  include: { clientProfile: true; employeeProfile: true; administratorProfile: true };
}>;

export type AuthedRequest = Request & { currentUser?: CurrentUser };

export function currentUser(req: Request): CurrentUser {
  const user = (req as AuthedRequest).currentUser;
  if (!user) throw new Error("Sign in required.");
  return user;
}

export function param(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] : String(value || "");
}
