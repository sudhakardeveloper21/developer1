import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import multer from "multer";
import { env } from "../config/env.js";
import type { CurrentUser } from "../types.js";
import { prisma } from "../db.js";
import { organizationIdFor } from "./org.js";

const IMAGE = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp"]);
const DOCUMENT = new Set([".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".csv", ".zip"]);
const VIDEO = new Set([".mp4", ".mov", ".webm"]);
const BLOCKED = new Set([".exe", ".bat", ".cmd", ".sh", ".js", ".html", ".htm", ".php", ".py", ".svg"]);

export function ensureUploadDirs() {
  fs.mkdirSync(path.resolve(env.uploadDir), { recursive: true });
  fs.mkdirSync(path.resolve(env.publicUploadDir), { recursive: true });
}

function isInsideUploadRoot(candidate: string) {
  const uploadRoot = path.resolve(env.uploadDir);
  const prefix = uploadRoot.endsWith(path.sep) ? uploadRoot : `${uploadRoot}${path.sep}`;
  return candidate === uploadRoot || candidate.startsWith(prefix);
}

export function resolveStoredPath(storedPath: string) {
  if (!storedPath) return "";
  const uploadRoot = path.resolve(env.uploadDir);
  const normalized = storedPath.replace(/\\/g, "/");
  const baseName = path.basename(normalized);
  const candidates = [
    path.resolve(storedPath),
    path.resolve(uploadRoot, storedPath),
    path.resolve(uploadRoot, storedPath.replace(/^private[\\/]/, "")),
    path.resolve(uploadRoot, normalized.replace(/^private\//, "")),
    path.resolve(uploadRoot, baseName),
  ];
  const existing = candidates.find((candidate) => isInsideUploadRoot(candidate) && fs.existsSync(candidate));
  return existing || candidates.find((candidate) => isInsideUploadRoot(candidate)) || "";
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

const PROFILE_IMAGE = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export function classifyProfileImage(filename: string, size: number) {
  const ext = path.extname(filename).toLowerCase();
  if (!PROFILE_IMAGE.has(ext)) throw new Error("Use a JPG, JPEG, PNG or WEBP image.");
  if (size > 10 * 1024 * 1024) throw new Error("This file is too large.");
  return "image";
}

export function assertProfileImageBytes(filePath: string) {
  const buffer = fs.readFileSync(filePath);
  const jpeg = buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const png = buffer.length > 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  const webp = buffer.length > 12 && buffer.subarray(0, 4).toString("ascii") === "RIFF" && buffer.subarray(8, 12).toString("ascii") === "WEBP";
  if (!jpeg && !png && !webp) throw new Error("Use a JPG, JPEG, PNG or WEBP image.");
}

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
    if (user.role === "SUPER_ADMIN") return attachment;
    if (user.employeeProfile) {
      const assigned = attachment.order && (
        attachment.order.assignedProducerId === user.employeeProfile.id
        || attachment.order.assignedAccountManagerId === user.employeeProfile.id
      );
      const taskAssigned = attachment.task?.assignedEmployeeId === user.employeeProfile.id;
      return assigned || taskAssigned ? attachment : null;
    }
    return null;
  }
  if (user.role === "CLIENT") {
    if (!attachment.clientVisible) return null;
    if (attachment.order && attachment.order.clientId !== user.clientProfile?.id) return null;
    if (attachment.task && attachment.task.clientId !== user.clientProfile?.id) return null;
    if (attachment.contract && attachment.contract.clientId !== user.clientProfile?.id) return null;
    return attachment;
  }
  if (user.employeeProfile) {
    const assigned = attachment.order && (
      attachment.order.assignedProducerId === user.employeeProfile.id
      || attachment.order.assignedAccountManagerId === user.employeeProfile.id
    );
    const taskAssigned = attachment.task?.assignedEmployeeId === user.employeeProfile.id;
    return assigned || taskAssigned ? attachment : null;
  }
  return attachment;
}
