import { env } from "./config/env.js";
import { createApp } from "./app.js";

createApp()
  .then((app) => {
    app.listen(env.port, "0.0.0.0", () => {
      console.log(JSON.stringify({ level: "info", message: "Content Club listening", port: env.port }));
    });
  })
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
