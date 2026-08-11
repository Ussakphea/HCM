import { test, expect } from "@playwright/test";

/**
 * Placeholder smoke test — proves the pipeline (build → serve → Playwright → CI gate) works
 * end-to-end before there's real product UI to test against. Replace with the first real
 * Core HR flow (e.g. "admin creates an entity") in Phase 1.
 */
test("core-hr app boots and serves a page", async ({ page }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBeTruthy();
  await expect(page).toHaveTitle(/.+/);
});
