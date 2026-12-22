import { test, expect } from "@playwright/test";

test("phase4.1: TOP area dialog closes on Escape", async ({ page }) => {
  await page.goto("/index.html");
  await page.waitForFunction(
    () => typeof (window as any).closeTopRegionModal === "function",
  );
  await page.click("#btn-top-area");
  const modal = page.locator("#top-region-modal");
  await expect(modal).toHaveAttribute("aria-hidden", "false");
  await page.keyboard.press("Escape");
  await expect(modal).toHaveAttribute("aria-hidden", "true");
});