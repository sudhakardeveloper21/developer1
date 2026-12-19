import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { env } from "../config/env.js";
import type { CurrentUser } from "../types.js";
import { prisma } from "../db.js";
import { organizationIdFor } from "./org.js";

const IMAGE = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp"]);
const DOCUMENT = new Set([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".csv"]);
const VIDEO = new Set([".mp4", ".mov", ".webm"]);
const BLOCKED = new Set([".exe", ".bat", ".cmd", ".sh", ".js", ".html", ".htm", ".php", ".py", ".svg"]);

export function ensureUploadDirs() {
  fs.mkdirSync(path.resolve(env.uploadDir), { recursive: true });
  fs.mkdirSync(path.resolve(env.publicUploadDir), { recursive: true });
}

export function resolveStoredPath(storedPath: string) {
  if (!storedPath) return "";
  const uploadRoot = path.resolve(env.uploadDir);
  const candidates = [
    path.resolve(storedPath),
    path.resolve(uploadRoot, storedPath),
    path.resolve(uploadRoot, storedPath.replace(/^private[\\/]/, "")),
  ];
  const existing = candidates.find((candidate) => candidate.startsWith(uploadRoot) && fs.existsSync(candidate));
  return existing || candidates.find((candidate) => candidate.startsWith(uploadRoot)) || "";
}

export const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      ensureUploadDirs();
      cb(null, path.resolve(env.uploadDir));
    },
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase().slice(0, 16);
      cb(null, `${crypto.randomUUID()}${ext}`);
    },
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
});

export function classifyUpload(filename: string, size: number) {
  const ext = path.extname(filename).toLowerCase();
  if (BLOCKED.has(ext) || (!IMAGE.has(ext) && !DOCUMENT.has(ext) && !VIDEO.has(ext))) {
    throw new Error("This file type is not allowed.");
  }
  const category = IMAGE.has(ext) ? "image" : VIDEO.has(ext) ? "video" : "document";
  const limit = category === "image" ? 10 * 1024 * 1024 : category === "video" ? 100 * 1024 * 1024 : 25 * 1024 * 1024;
  if (size > limit) throw new Error("This file is too large.");
  return category;
}

export async function canDownloadAttachment(user: CurrentUser, attachmentId: string) {
  const attachment = await prisma.attachment.findFirst({
    where: { id: attachmentId, deletedAt: null },
    include: { order: true, task: true, contract: true },
  });
  if (!attachment) return null;
  const orgId = organizationIdFor(user);
  if (!orgId || attachment.organizationId !== orgId) return null;
  if (attachment.ownerUserId) {
    if (user.id === attachment.ownerUserId) return attachment;
    if (user.role === "SUPER_ADMIN" || user.role === "STUDIO_MANAGER") return attachment;
    return null;
  }
  if (user.role === "CLIENT") {
    if (!attachment.clientVisible) return null;
    if (attachment.order && attachment.order.clientId !== user.clientProfile?.id) return null;
    if (attachment.task && attachment.task.clientId !== user.clientProfile?.id) return null;
    if (attachment.contract && attachment.contract.clientId !== user.clientProfile?.id) return null;
    return attachment;
  }
  if (user.role === "PRODUCER" || user.role === "QUALITY_ANALYST") {
    if (attachment.task?.assignedEmployeeId === user.employeeProfile?.id) return attachment;
    if (attachment.order?.assignedProducerId === user.employeeProfile?.id) return attachment;
    return null;
  }
  return attachment;
}
