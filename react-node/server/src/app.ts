import path from "node:path";
import express from "express";
import helmet from "helmet";
import session from "express-session";
import { assertRuntimeSecrets, databaseUrl, env } from "./config/env.js";
import { loadUser } from "./middleware/auth.js";
import { MysqlSessionStore } from "./middleware/sessionStore.js";
import { api } from "./routes/api.js";
import { ensureUploadDirs } from "./services/files.js";

export async function createApp() {
  assertRuntimeSecrets();
  ensureUploadDirs();

  const app = express();
  app.set("trust proxy", 1);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ extended: false }));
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
  app.use("/api", api);
  app.use("/catalog", express.static(path.resolve(env.publicUploadDir)));

  const clientDir = path.resolve(process.cwd(), "client/dist");
  app.use(express.static(clientDir));
  app.get("/{*path}", (_req, res) => {
    res.sendFile(path.join(clientDir, "index.html"));
  });
  return app;
}
