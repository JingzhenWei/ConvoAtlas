import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  use: {
    baseURL: "http://127.0.0.1:31845",
    channel: process.env.PLAYWRIGHT_CHANNEL || undefined,
    viewport: { width: 900, height: 850 },
  },
  webServer: {
    command: "npm start",
    env: { PORT: "31845", ATLAS_DB: ":memory:", HOST: "127.0.0.1", ATLAS_OWNER_TOKENS: "{}" },
    url: "http://127.0.0.1:31845/healthz",
    reuseExistingServer: false,
  },
});
