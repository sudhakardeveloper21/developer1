import fs from "node:fs";
import path from "node:path";
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { currentUser, param } from "../types.js";
import { canDownloadAttachment, resolveStoredPath } from "../services/files.js";
import { prisma } from "../db.js";
import { env } from "../config/env.js";

export const filesRouter = Router();

filesRouter.get("/:id", requireAuth, async (req, res) => {
  const user = currentUser(req);
  const attachment = await canDownloadAttachment(user, param(req, "id"));
  if (!attachment) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const filePath = resolveStoredPath(attachment.storedPath);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  res.download(filePath, attachment.originalFilename);
});

filesRouter.get("/profile/:userId", requireAuth, async (req, res) => {
  const user = currentUser(req);
  const target = await prisma.user.findUnique({ where: { id: param(req, "userId") }, include: { clientProfile: true } });
  if (!target?.profileImage) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const sameOrg = user.administratorProfile?.organizationId && target.clientProfile?.organizationId === user.administratorProfile.organizationId;
  if (user.id !== target.id && user.role !== "SUPER_ADMIN" && user.role !== "STUDIO_MANAGER" && !sameOrg) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const filePath = resolveStoredPath(target.profileImage) || path.resolve(target.profileImage);
  if (!fs.existsSync(filePath)) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  res.sendFile(filePath);
});
