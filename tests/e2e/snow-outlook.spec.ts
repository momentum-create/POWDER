import { test, expect, type Page } from "@playwright/test";

/**
 * 今日デフォルト・観測→これから1行・観測降雪順。JA/EN。
 * アメダスはモックし、予報は既存の weather キャッシュに任せる（無くても観測側は出る）。
 */

const HOUR = 3600000;
const MAX_ID = 3000;

const PACKS = [
  { name: "JA", html: "/", obs: /観測/, fc: /これから/, sort: "観測降雪順" },
  { name: "EN", html: "/ski-powder-hunter-en.html", obs: /Observed/, fc: /Forecast/, sort: "observed overnight" },
];

function jstIso(ms: number) {
  const d = new Date(ms + 9 * HOUR);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}T${p(d.getUTCHours())}:00:00+09:00`;
}

function buildMocks() {
  const nowMs = Date.now();
  const last = Math.floor((nowMs - 8 * 60000) / HOUR) * HOUR;
  const links: Record<string, unknown> = {};
  for (let id = 1; id <= MAX_ID; id++) {
    links[String(id)] = {
      station_id: "A1",
      station_name: "テスト近傍",
      station_name_en: "Test-Near",
      station_alt_m: 300,
      dist_km: 6.5,
      elev_diff_base_m: 120,
      elev_diff_top_m: 400,
      usable: true,
    };
  }
  const hours = 48;
  const hourly = {
    first_hour: jstIso(last - (hours - 1) * HOUR),
    hours,
    stations: { A1: new Array(hours).fill(1) },
  };
  return {
    links: { links },
    latest: {
      observed_at: jstIso(last),
      status: "ok",
      active_station_count: 300,
      stations: { A1: { name: "テスト近傍", snow: 40, snow_q: 0, snow1h: 1, snow6h: 3, snow24h: 12 } },
    },
    hourly,
  };
}

async function mock(page: Page, mocks: ReturnType<typeof buildMocks>) {
  await page.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|google-analytics/, (r) => r.abort());
  await page.route("**/data/amedas-snow-links.json*", (r) => r.fulfill({ json: mocks.links }));
  await page.route("**/data/amedas-snow-latest.json*", (r) => r.fulfill({ json: mocks.latest }));
  await page.route("**/data/amedas-snow-recent.json*", (r) => r.fulfill({ status: 404, body: "" }));
  await page.route("**/data/amedas-snow-hourly.json*", (r) => r.fulfill({ json: mocks.hourly }));
  await page.route("https://www.jma.go.jp/bosai/amedas/data/map/*.json", (r) =>
    r.fulfill({ json: { A1: { snow1h: [1, 0] } }, headers: { "access-control-allow-origin": "*" } })
  );
}

for (const pack of PACKS) {
  test.describe(`snow outlook (${pack.name})`, () => {
    test("opens on today and shows the observed→upcoming line", async ({ page }) => {
      await mock(page, buildMocks());
      await page.goto(pack.html, { waitUntil: "domcontentloaded" });
      await page.waitForFunction(
        () => typeof (window as any).AmedasNearby !== "undefined" && document.querySelectorAll("#resort-list .pw-card").length > 3,
        null,
        { timeout: 45_000 }
      );
      // let の targetDayOffset は window に載らないので、今日ボタンが選ばれているかで確認する
      const todayActive = await page.evaluate(() => {
        const b = document.querySelector('.date-btn.active, .date-card.is-active') as HTMLElement | null;
        return b ? b.getAttribute("data-offset") : null;
      });
      expect(todayActive).toBe("0");
      await expect(page.locator("#resort-list .pw-now").first()).toBeAttached({ timeout: 20_000 });
      await expect(page.locator("#resort-list .pw-now").first()).toContainText(pack.obs);
      await expect(page.locator("#resort-list [data-now-obs]").first()).toBeAttached();
    });

    test("sort by observed overnight is on the top toolbar and can be selected", async ({ page }) => {
      await mock(page, buildMocks());
      await page.goto(pack.html, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("#top-sort-select", { timeout: 45_000 });
      await expect(page.locator('#top-sort-select option[value="observed"]')).toHaveCount(1);
      // モバイルの初期表示はトップ画面なので、見える方の select を使う
      await page.locator("#top-sort-select").selectOption("observed");
      await expect(page.locator("#top-sort-select")).toHaveValue("observed");
      await expect(page.locator("#sort-select option[value=\"observed\"]")).toHaveCount(1);
    });
  });
}
