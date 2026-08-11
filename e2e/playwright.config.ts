import { defineConfig, devices } from "@playwright/test";

/**
 * Points at core-hr by default. Once ess and the API are wired together, add
 * a second `projects` entry (or a second config) rather than overloading this one —
 * the two apps have different auth/session setups and shouldn't share a baseURL.
 */
export default defineConfig({
  testDir: "./tests",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["html", { open: "never" }]],
  use: {
    baseURL: process.env.CORE_HR_URL ?? "http://localhost:3001",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
