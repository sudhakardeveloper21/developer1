import { prisma } from "../db.js";
import { classifyUpload } from "./files.js";

type Uploaded = { originalname: string; path: string; size: number; mimetype: string };

export async function saveTaskUploads(input: {
  files: Uploaded[];
  organizationId: string;
  orderId: string;
  taskId: string;
  uploadedById: string;
  purpose: string;
  clientVisible: boolean;
}) {
  const saved = [];
  for (const file of input.files) {
    const category = classifyUpload(file.originalname, file.size);
    saved.push(await prisma.attachment.create({
      data: {
        organizationId: input.organizationId,
        orderId: input.orderId,
        taskId: input.taskId,
        purpose: input.purpose,
        category,
        clientVisible: input.clientVisible,
        originalFilename: file.originalname,
        storedPath: file.path,
        fileSize: file.size,
        contentType: file.mimetype,
        uploadedById: input.uploadedById,
      },
    }));
  }
  return saved;
}

export function uploadedFiles(req: { files?: unknown; file?: Uploaded }) {
  if (Array.isArray(req.files)) return req.files as Uploaded[];
  if (req.file) return [req.file];
  return [];
}
