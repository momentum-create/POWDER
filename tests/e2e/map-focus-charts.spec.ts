import { test, expect } from "@playwright/test";

test.describe("map focus charts", () => {
  test("JA mobile 390: detail sheet shows snow and temp charts", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /マップで全ゲレンデを見る/ }).click();
    await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => {
      // @ts-expect-error app globals
      selectResort(1, { noMove: true });
    });
    const body = page.locator("#map-detail-sheet-body");
    await expect(body.locator(".map-focus-snow-card")).toBeVisible({ timeout: 90_000 });
    await expect(body.locator(".map-focus-temp-card")).toBeVisible();
    await page.locator("#map-detail-sheet").screenshot({
      path: "docs/design/verify-map-focus-390-ja.png",
    });
  });

  test("JA desktop 1280: leaflet popup shows charts", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /マップで全ゲレンデを見る/ }).click();
    await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => {
      // @ts-expect-error app globals
      selectResort(1, { noMove: true });
    });
    const popup = page.locator(".leaflet-popup-content");
    await expect(popup).toBeVisible({ timeout: 30_000 });
    await expect(popup.locator(".map-focus-snow-card")).toBeVisible({ timeout: 90_000 });
    await expect(popup.locator(".map-focus-temp-card")).toBeVisible();
    await expect(popup.locator(".popup-head-compact")).toBeVisible();
    await page.locator(".leaflet-popup").screenshot({
      path: "docs/design/verify-map-focus-1280-ja.png",
    });
  });

  test("EN desktop 1280: leaflet popup shows charts", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/ski-powder-hunter-en.html", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /View all resorts on map/i }).click();
    await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => {
      // @ts-expect-error app globals
      selectResort(1, { noMove: true });
    });
    const popup = page.locator(".leaflet-popup-content");
    await expect(popup.locator(".map-focus-snow-card")).toBeVisible({ timeout: 90_000 });
    await page.locator(".leaflet-popup").screenshot({
      path: "docs/design/verify-map-focus-1280-en.png",
    });
  });

  test("EN mobile 390: detail sheet shows charts", async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/ski-powder-hunter-en.html", { waitUntil: "domcontentloaded" });
    await page.getByRole("button", { name: /View all resorts on map/i }).click();
    await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
    await page.evaluate(() => {
      // @ts-expect-error app globals
      selectResort(1, { noMove: true });
    });
    const body = page.locator("#map-detail-sheet-body");
    await expect(body.locator(".map-focus-snow-card")).toBeVisible({ timeout: 90_000 });
    await page.locator("#map-detail-sheet").screenshot({
      path: "docs/design/verify-map-focus-390-en.png",
    });
  });
});