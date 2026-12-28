import { defineConfig } from "@playwright/test";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const clientDirectory = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./node_modules/.cache/playwright-results",
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4179",
    browserName: "chromium",
    channel: "msedge",
    headless: true
  },
  webServer: {
    command: "npm run dev -- --host 127.0.0.1 --port 4179 --strictPort",
    cwd: clientDirectory,
    url: "http://127.0.0.1:4179",
    reuseExistingServer: false,
    timeout: 30_000
  }
});
