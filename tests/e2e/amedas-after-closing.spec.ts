import { test, expect, type Page } from "@playwright/test";

/**
 * 「営業終了後の降雪」（前日15〜24時／0時〜今）と、気象庁への取りに行き方（軽さ）の確認。
 *  - 静的ファイル（amedas-snow-hourly.json）が2時間遅れているとき、気象庁の毎正時ファイルを2つだけ取る
 *  - 取った値は localStorage に残り、再読み込みでは取りに行かない
 *  - 通信節約（saveData）のときは取りに行かない
 *  - 静的ファイルが無くても既存のブロックは壊れない
 * JA / EN で同じ振る舞いをすること。
 */

const HOUR = 3600000;
const MAX_ID = 3000;

const PACKS = [
  { name: "JA", html: "/", tag: /営業終了後の降雪/, label: /前日15–24時|今日15–\d+時/ },
  { name: "EN", html: "/ski-powder-hunter-en.html", tag: /Snow after closing/, label: /Yest\. 15–24h|Today 15–\d+h/ },
];

function jstIso(ms: number) {
  const d = new Date(ms + 9 * HOUR);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:00:00+09:00`;
}

function buildMocks(staticLagHours: number) {
  const nowMs = Date.now();
  const expectedLatest = Math.floor((nowMs - 8 * 60000) / HOUR) * HOUR;
  const staticLast = expectedLatest - staticLagHours * HOUR;
  const links: Record<string, unknown> = {};
  for (let id = 1; id <= MAX_ID; id++) {
    links[String(id)] = { station_id: "A1", station_name: "テスト近傍", station_name_en: "Test-Near", station_alt_m: 300, dist_km: 6.5, elev_diff_base_m: 120, elev_diff_top_m: 400, usable: true };
  }
  const latest = {
    observed_at: jstIso(staticLast),
    status: "ok",
    active_station_count: 300,
    stations: { A1: { name: "テスト近傍", snow: 30, snow_q: 0, snow1h: 1, snow6h: 3, snow24h: 12 } },
  };
  const hours = 48;
  const hourly = {
    first_hour: jstIso(staticLast - (hours - 1) * HOUR),
    hours,
    stations: { A1: new Array(hours).fill(1) },
  };
  return { links: { links }, latest, hourly, expectedLatest, staticLast };
}

async function setup(page: Page, mocks: ReturnType<typeof buildMocks>, opts: { hourly404?: boolean } = {}) {
  const jma: string[] = [];
  await page.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|google-analytics/, (r) => r.abort());
  await page.route("**/data/amedas-snow-links.json*", (r) => r.fulfill({ json: mocks.links }));
  await page.route("**/data/amedas-snow-latest.json*", (r) => r.fulfill({ json: mocks.latest }));
  await page.route("**/data/amedas-snow-recent.json*", (r) => r.fulfill({ status: 404, body: "" }));
  await page.route("**/data/amedas-snow-hourly.json*", (r) =>
    opts.hourly404 ? r.fulfill({ status: 404, body: "" }) : r.fulfill({ json: mocks.hourly })
  );
  await page.route("https://www.jma.go.jp/bosai/amedas/data/map/*.json", (r) => {
    jma.push(r.request().url());
    r.fulfill({
      json: { A1: { snow1h: [2, 0] } },
      headers: { "access-control-allow-origin": "*" },
    });
  });
  return jma;
}

async function openToday(page: Page, html: string) {
  await page.goto(html, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => typeof (window as any).setTargetDayOffset === "function" && document.querySelectorAll("#resort-list .pw-card").length > 6,
    null,
    { timeout: 45_000 }
  );
  await page.evaluate(() => (window as any).setTargetDayOffset(0));
}

/** 最初の「営業終了後の降雪」の合計が、1秒おいて2回続けて同じになるまで待って返す。 */
async function settledTotal(page: Page) {
  const read = async () => Number(await page.locator("#resort-list .amedas-after").first().getAttribute("data-amedas-after"));
  let prev = await read();
  for (let i = 0; i < 10; i++) {
    await page.waitForTimeout(1000);
    const cur = await read();
    if (cur === prev) return cur;
    prev = cur;
  }
  return prev;
}

for (const pack of PACKS) {
  test.describe(`amedas after closing (${pack.name})`, () => {
    test("fetches only the 2 missing hours, shows the window, and does not refetch after reload", async ({ page }) => {
      const mocks = buildMocks(2);
      const jma = await setup(page, mocks);
      await openToday(page, pack.html);
      const block = page.locator("#resort-list .amedas-after").first();
      await expect(block).toBeAttached({ timeout: 20_000 });
      await expect(block).toContainText(pack.tag);
      await expect(block).toContainText(pack.label);
      // 静的値で先に出て、あとから気象庁の2時間分が入って作り直される。落ち着くまで待つ
      await expect.poll(() => jma.length, { timeout: 20_000 }).toBe(2);
      const total = await settledTotal(page);
      expect(total).toBeGreaterThan(0);
      expect(jma.length).toBe(2);
      expect(jma.every((u) => /map\/\d{14}\.json$/.test(u))).toBe(true);
      const stamps = jma.map((u) => u.match(/(\d{14})\.json/)![1]).sort();
      expect(stamps[0] < stamps[1]).toBe(true);

      // 再読み込み: 取った値は localStorage に残っているので、気象庁へは行かない
      jma.length = 0;
      await openToday(page, pack.html);
      await expect(page.locator("#resort-list .amedas-after").first()).toBeAttached({ timeout: 20_000 });
      const total2 = await settledTotal(page);
      expect(jma.length).toBe(0);
      expect(total2).toBe(total);
    });

    test("does not call JMA when the static file is current", async ({ page }) => {
      const mocks = buildMocks(0);
      const jma = await setup(page, mocks);
      await openToday(page, pack.html);
      await expect(page.locator("#resort-list .amedas-after").first()).toBeAttached({ timeout: 20_000 });
      await page.waitForTimeout(1500);
      expect(jma.length).toBe(0);
    });

    test("caps the live fetch at 4 files when the static file is far behind", async ({ page }) => {
      const mocks = buildMocks(10);
      const jma = await setup(page, mocks);
      await openToday(page, pack.html);
      await expect(page.locator("#resort-list .amedas-nearby").first()).toBeAttached({ timeout: 20_000 });
      await page.waitForTimeout(2500);
      expect(jma.length).toBeLessThanOrEqual(4);
    });

    test("saveData: no JMA request, static values still shown", async ({ page }) => {
      const mocks = buildMocks(2);
      const jma = await setup(page, mocks);
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "connection", { value: { saveData: true }, configurable: true });
      });
      await openToday(page, pack.html);
      await expect(page.locator("#resort-list .amedas-after").first()).toBeAttached({ timeout: 20_000 });
      await page.waitForTimeout(1500);
      expect(jma.length).toBe(0);
    });

    test("without the hourly file the existing block is unchanged", async ({ page }) => {
      const mocks = buildMocks(2);
      const jma = await setup(page, mocks, { hourly404: true });
      await openToday(page, pack.html);
      await expect(page.locator("#resort-list .amedas-nearby").first()).toBeAttached({ timeout: 20_000 });
      await page.waitForTimeout(1500);
      await expect(page.locator("#resort-list .amedas-after")).toHaveCount(0);
      expect(jma.length).toBe(0);
    });
  });
}
