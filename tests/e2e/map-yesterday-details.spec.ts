import { test, expect } from "@playwright/test";

/** YM3: yesterday on map rail → from-map detail → switch to today (JA). */
test("YM3 JA: yesterday map detail uses observed glance", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript(() => {
    const RealDate = Date;
    const fixedMs = new RealDate("2026-12-24T12:00:00+09:00").getTime();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).Date = class extends RealDate {
      constructor(...args: [] | [string | number | Date]) {
        if (args.length === 0) {
          super(fixedMs);
          return;
        }
        super(...(args as [string | number | Date]));
      }
      static now() {
        return fixedMs;
      }
    };
  });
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
  await expect(body.locator(".map-focus-snow-card")).toBeVisible();
  await expect(body.locator(".map-focus-temp-card")).toHaveCount(0);
  await body.locator('.popup-day-tab[data-offset="0"]').click();
  await expect(body).not.toContainText(/昨日の観測降雪/);
  await expect(body.locator(".map-focus-temp-card")).toBeVisible({ timeout: 15_000 });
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
  await expect(body.locator(".map-focus-snow-card")).toBeVisible();
  await expect(body.locator(".map-focus-temp-card")).toHaveCount(0);
});