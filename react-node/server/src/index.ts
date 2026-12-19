import { env } from "./config/env.js";
import { createApp } from "./app.js";
import { prisma } from "./db.js";

createApp()
  .then((app) => {
    const server = app.listen(env.port, "0.0.0.0", () => {
      console.log(JSON.stringify({ level: "info", message: "Content Club listening", port: env.port }));
    });
    const shutdown = () => {
      server.close(() => {
        void prisma.$disconnect().finally(() => process.exit(0));
      });
    };
    process.on("SIGINT", shutdown);
    process.on("SIGTERM", shutdown);
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
