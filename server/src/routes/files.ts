import fs from "node:fs";
import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { currentUser, param } from "../types.js";
import { canDownloadAttachment, resolveStoredPath } from "../services/files.js";
import { prisma } from "../db.js";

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
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.download(filePath, attachment.originalFilename);
});

filesRouter.get("/logo/:clientId", requireAuth, async (req, res) => {
  const user = currentUser(req);
  const client = await prisma.clientProfile.findUnique({ where: { id: param(req, "clientId") } });
  if (!client?.companyLogo) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const sameClient = user.clientProfile?.id === client.id;
  const sameOrg = user.administratorProfile?.organizationId === client.organizationId;
  if (!sameClient && user.role !== "SUPER_ADMIN" && !sameOrg) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const filePath = resolveStoredPath(client.companyLogo);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  res.sendFile(filePath);
});

filesRouter.get("/profile/:userId", requireAuth, async (req, res) => {
  const user = currentUser(req);
  const target = await prisma.user.findUnique({ where: { id: param(req, "userId") }, include: { clientProfile: true } });
  if (!target?.profileImage) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const sameOrg = user.administratorProfile?.organizationId && target.clientProfile?.organizationId === user.administratorProfile.organizationId;
  if (target.protectedAccount && user.id !== target.id) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  if (user.id !== target.id && user.role !== "SUPER_ADMIN" && !user.employeeProfile && !sameOrg) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const filePath = resolveStoredPath(target.profileImage);
  if (!filePath || !fs.existsSync(filePath)) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  res.sendFile(filePath);
});
