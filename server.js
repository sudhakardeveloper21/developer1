"use strict";

const fs = require("node:fs");
const path = require("node:path");

const entry = path.join(__dirname, "dist", "server", "src", "index.js");
if (!fs.existsSync(entry)) {
  console.error("Compiled server entry is missing. Run npm run build first.");
  process.exit(1);
}

require(entry);
