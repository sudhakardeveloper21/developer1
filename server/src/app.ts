import path from "node:path";
import express from "express";
import helmet from "helmet";
import session from "express-session";
import crypto from "node:crypto";
import { assertRuntimeSecrets, databaseUrl, env } from "./config/env.js";
import { loadUser, requireMfa } from "./middleware/auth.js";
import { ensureProtectedAccount } from "./security/protectedAccount.js";
import { MysqlSessionStore } from "./middleware/sessionStore.js";
import { api } from "./routes/api.js";
import { ensureUploadDirs } from "./services/files.js";
import { applyDeletedLabels } from "./auth/deletedDisplay.js";
import { stripMoneyFields, stripSensitiveFields } from "./auth/publicUser.js";
import type { AuthedRequest } from "./types.js";
import { ZodError } from "zod";

export async function createApp() {
  assertRuntimeSecrets();
  ensureUploadDirs();
  await ensureProtectedAccount();

  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use((req, res, next) => {
    const requestId = String(req.get("x-request-id") || crypto.randomUUID());
    (req as typeof req & { requestId?: string }).requestId = requestId;
    res.setHeader("X-Request-Id", requestId);
    next();
  });
  app.use(helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com"],
        imgSrc: ["'self'", "data:", "blob:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        ...(env.cookieSecure ? {} : { upgradeInsecureRequests: null }),
      },
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: env.cookieSecure ? { maxAge: 15552000, includeSubDomains: true } : false,
  }));
  app.use((_req, res, next) => {
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: false, limit: "2mb" }));
  app.use("/api", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      const origin = req.get("origin");
      if (origin && origin !== env.appUrl) {
        res.status(403).json({ error: "This request origin is not allowed." });
        return;
      }
      const type = String(req.get("content-type") || "");
      if (req.method !== "DELETE" && type && !type.includes("application/json") && !type.includes("multipart/form-data") && !type.includes("application/x-www-form-urlencoded")) {
        res.status(415).json({ error: "Unsupported content type." });
        return;
      }
    }
    next();
  });
  app.use((req, res, next) => {
    const original = res.json.bind(res);
    const allowDateOfBirth = (req.originalUrl || req.url || "").split("?")[0] === "/api/auth/me";
    res.json = ((body: unknown) => {
      if (res.headersSent) return res;
      const cleaned = applyDeletedLabels(stripSensitiveFields(body, allowDateOfBirth));
      const role = (req as AuthedRequest).currentUser?.role;
      const hideMoney = Boolean(role && role !== "SUPER_ADMIN");
      return original(hideMoney ? stripMoneyFields(cleaned) : cleaned);
    }) as typeof res.json;
    next();
  });
  app.use(
    session({
      name: "cc.sid",
      secret: process.env.SESSION_SECRET as string,
      resave: false,
      saveUninitialized: false,
      store: new MysqlSessionStore(databaseUrl()),
      cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: env.cookieSecure,
        maxAge: 1000 * 60 * 60 * 24 * 14,
      },
    }),
  );
  app.use(loadUser);
  app.use("/api/admin", requireMfa);
  app.use("/api/employee", requireMfa);
  app.use("/api/client", requireMfa);
  app.use("/api/files", requireMfa);
  app.use("/api", api);
  app.use("/catalog", express.static(path.resolve(env.publicUploadDir)));

  const clientDir = path.resolve(process.cwd(), "client/dist");
  app.use(express.static(clientDir));
  app.get("/{*path}", (_req, res) => {
    res.sendFile(path.join(clientDir, "index.html"));
  });
  app.use((error: unknown, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof ZodError) {
      res.status(400).json({ error: "Check the submitted fields and try again." });
      return;
    }
    console.error(error instanceof Error ? error.stack || error.message : error);
    res.status(500).json({ error: "The request could not be completed." });
  });
  return app;
}
