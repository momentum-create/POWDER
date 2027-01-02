import { test, expect } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const HOUR_MS = 3600000;
const JST_MS = 9 * HOUR_MS;

function parseJstHour(iso: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})/.exec(iso);
  if (!m) return null;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4]) - JST_MS;
}

function jstYmd(ms: number): string {
  const d = new Date(ms + JST_MS);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}

/** Yesterday's AMeDAS prevDay hours: JST 01:00 through next-day 00:00. */
function yesterdayHoursCovered(todayYmd: string, firstMs: number, lastMs: number): boolean {
  const todayStart = new Date(`${todayYmd}T00:00:00+09:00`).getTime();
  if (!Number.isFinite(todayStart)) return false;
  const needFrom = todayStart - 23 * HOUR_MS;
  const needTo = todayStart;
  return needFrom >= firstMs && needTo <= lastMs;
}

/**
 * Freeze JA YM3 to a noon that matches committed rolling caches.
 * A hardcoded calendar day drifts off the 48h AMeDAS window and the snow card disappears.
 */
function freezeIsoFromCommittedCaches(): string {
  const root = process.cwd();
  const hourly = JSON.parse(fs.readFileSync(path.join(root, "data/amedas-snow-hourly.json"), "utf8"));
  const weather = JSON.parse(fs.readFileSync(path.join(root, "data/weather.json"), "utf8"));
  const firstMs = parseJstHour(String(hourly.first_hour || ""));
  const hours = Number(hourly.hours);
  if (firstMs == null || !Number.isFinite(hours) || hours < 1) {
    throw new Error("YM3: amedas-snow-hourly.json is missing first_hour/hours");
  }
  const lastMs = firstMs + (hours - 1) * HOUR_MS;
  const weatherDays: string[] = Array.isArray(weather?.["1"]?.time) ? weather["1"].time : [];

  for (const day of weatherDays) {
    if (typeof day === "string" && yesterdayHoursCovered(day, firstMs, lastMs)) {
      return `${day}T12:00:00+09:00`;
    }
  }

  // Last complete JST yesterday inside the hourly window; freeze the following noon.
  for (let dayStart = lastMs; dayStart >= firstMs; dayStart -= HOUR_MS) {
    const todayYmd = jstYmd(dayStart + 12 * HOUR_MS);
    if (yesterdayHoursCovered(todayYmd, firstMs, lastMs)) {
      return `${todayYmd}T12:00:00+09:00`;
    }
  }

  throw new Error("YM3: no cache day covers AMeDAS yesterday hours");
}

const YM3_JA_FREEZE_ISO = freezeIsoFromCommittedCaches();

/** YM3: yesterday on map rail → from-map detail → switch to today (JA). */
test("YM3 JA: yesterday map detail uses observed glance", async ({ page }) => {
  test.setTimeout(120_000);
  await page.addInitScript((fixedIso) => {
    const RealDate = Date;
    const fixedMs = new RealDate(fixedIso).getTime();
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
  }, YM3_JA_FREEZE_ISO);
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
