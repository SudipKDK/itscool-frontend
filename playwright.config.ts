import { defineConfig, devices } from "@playwright/test";

// Smoke tests against a running app: backend on :5005 with `npm run seed` demo data, frontend on :3000.
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  workers: 1, // one login per role; parallel runs would trip the login rate limit (20 per 15 min per IP)
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: process.env.E2E_BASE_URL ?? "http://localhost:3000",
    trace: "retain-on-failure",
    // Use an installed Chromium when set (e.g. /usr/bin/chromium); otherwise `npx playwright install chromium`.
    launchOptions: process.env.PW_CHROMIUM_PATH ? { executablePath: process.env.PW_CHROMIUM_PATH } : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
