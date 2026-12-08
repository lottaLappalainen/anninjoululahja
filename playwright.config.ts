import { defineConfig, devices } from "@playwright/test";

/**
 * E2E_BASE_URL runs the tests against a server that is already running (e.g. `next start`
 * with LOCAL_DATA_DIR pointing at a copy of the data); otherwise `npm run dev` is used.
 */
const external = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: external ?? "http://localhost:3000",
    trace: "on-first-retry",
  },
  projects: [{ name: "iphone", use: { ...devices["iPhone 15"] } }],
  webServer: external
    ? undefined
    : {
        command: "npm run dev",
        // The tests change data: never let this server reach the real Blob store.
        env: { E2E_TESTS: "1" },
        url: "http://localhost:3000",
        reuseExistingServer: !process.env.CI,
      },
});
