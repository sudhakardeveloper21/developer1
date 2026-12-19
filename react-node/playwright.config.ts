import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30000,
  use: { baseURL: process.env.APP_URL || "http://127.0.0.1:5173" },
  webServer: process.env.E2E_SERVER
    ? undefined
    : [
        {
          command: "npm.cmd run dev",
          url: "http://127.0.0.1:3000/api/health",
          reuseExistingServer: true,
          timeout: 120000,
        },
        {
          command: "npm.cmd run dev:client",
          url: "http://127.0.0.1:5173",
          reuseExistingServer: true,
          timeout: 120000,
        },
      ],
});
