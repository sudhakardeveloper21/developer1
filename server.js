"use strict";

const fs = require("node:fs");
const path = require("node:path");

const entry = path.join(__dirname, "dist", "server", "src", "index.js");
if (!fs.existsSync(entry)) {
  console.error("Compiled server entry is missing. Run npm run build first.");
  process.exit(1);
}

process.env.NODE_ENV = process.env.NODE_ENV || "production";
process.env.TOKIO_WORKER_THREADS = process.env.TOKIO_WORKER_THREADS || "2";
process.env.UV_THREADPOOL_SIZE = process.env.UV_THREADPOOL_SIZE || "2";

require(entry);
