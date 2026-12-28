import { defineConfig } from "@playwright/test";

const production = process.env.MIA_PREVIEW === "1";
const port = Number(process.env.MIA_TEST_PORT) || (production ? 5198 : 5197);
const url = "http://127.0.0.1:" + port;

export default defineConfig({
  testDir: "tests",
  outputDir: process.env.MIA_TEST_DIR || "test-results",
  testMatch: "**/*.pw.ts",
  fullyParallel: false,
  workers: 1,
  use: {
    baseURL: url,
    viewport: { width: 1180, height: 805 },
    contextOptions: { reducedMotion: "reduce" },
  },
  webServer: {
    command:
      "npm run " +
      (production ? "preview" : "dev") +
      " -- --mode test-browser --host 127.0.0.1 --port " +
      port +
      " --strictPort",
    url,
    reuseExistingServer: false,
  },
});
