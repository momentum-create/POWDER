import { test, expect } from "@playwright/test";

/** YM3: yesterday on map rail → from-map detail → switch to today (JA). */
test("YM3 JA: yesterday map detail uses observed glance", async ({ page }) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /マップで全ゲレンデを見る/ }).click();
  await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
  const yesterday = page.locator("#map-date-btns .date-card[data-offset='-1']");
  await expect(yesterday).toBeEnabled({ timeout: 90_000 });
  await yesterday.click();
  await expect(yesterday).toHaveClass(/is-active/);
  await page.evaluate(() => {
    // @ts-expect-error app globals
    selectResort(1, { noMove: true });
  });
  const body = page.locator("#map-detail-sheet-body");
  await expect(body).toContainText(/昨日の観測降雪/, { timeout: 30_000 });
  await body.locator('.popup-day-tab[data-offset="0"]').click();
  await expect(body).not.toContainText(/昨日の観測降雪/);
});

test("YM3 EN: yesterday map detail uses observed glance", async ({ page }) => {
  await page.goto("/ski-powder-hunter-en.html", { waitUntil: "domcontentloaded" });
  await page.getByRole("button", { name: /View all resorts on map/i }).click();
  await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
  const yesterday = page.locator("#map-date-btns .date-card[data-offset='-1']");
  await yesterday.click();
  await page.evaluate(() => {
    // @ts-expect-error app globals
    selectResort(1, { noMove: true });
  });
  const body = page.locator("#map-detail-sheet-body");
  await expect(body).toContainText(/Yesterday observed snow/);
});