import { Router } from "express";
import { prisma } from "../db.js";
import { authRouter } from "./auth.js";
import { publicRouter } from "./public.js";
import { adminRouter } from "./admin.js";
import { clientRouter } from "./client.js";
import { employeeRouter } from "./employee.js";
import { filesRouter } from "./files.js";
import { securityRouter } from "./security.js";

export const api = Router();

api.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, database: "up" });
  } catch {
    res.status(503).json({ ok: false, database: "down" });
  }
});

api.use("/auth", authRouter);
api.use("/public", publicRouter);
api.use("/admin", adminRouter);
api.use("/client", clientRouter);
api.use("/employee", employeeRouter);
api.use("/files", filesRouter);
api.use("/security", securityRouter);
api.use((_req, res) => {
  res.status(404).json({ error: "Not found." });
});
