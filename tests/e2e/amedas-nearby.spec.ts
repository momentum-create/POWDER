import { test, expect, type Page } from "@playwright/test";

/**
 * Stage 2: 「近くの実測」(AMeDAS) ブロック。JA / EN の両ページで同じ振る舞いをすること。
 * data/amedas-snow-*.json はモックし、ランキング・スコア系の表示が変わらないことも確認する。
 *
 * 画面に出るカードはその日の天気キャッシュで変わるため、ゲレンデ id は固定しない。
 * 全 id を「id % 3」で 3 種類に振り分け、表示されているカードから種類ごとに選ぶ。
 *   id % 3 === 1 → 近い観測点（primary）
 *   id % 3 === 2 → 遠い観測点（reference）
 *   id % 3 === 0 → usable:false（出さない）
 */

type Pack = { name: string; html: string; label: RegExp; ref: RegExp; credit: RegExp; none: string; toMap: RegExp; near: string };

const JA: Pack = {
  name: "JA",
  html: "/",
  label: /近くの実測/,
  ref: /参考値/,
  credit: /気象庁ホームページ（アメダス）を加工/,
  none: "—",
  toMap: /マップで全ゲレンデを見る/,
  near: "テスト近傍",
};
const EN: Pack = {
  name: "EN",
  html: "/ski-powder-hunter-en.html",
  label: /Nearby observation/,
  ref: /Reference only/,
  credit: /Japan Meteorological Agency \(AMeDAS\)/,
  none: "—",
  toMap: /View all resorts on map/i,
  near: "Test-Near", // 英語ページは station_name_en を使う
};

const MAX_ID = 3000;

function jstParts(offsetDays: number, atMs: number) {
  const d = new Date(atMs + 9 * 3600000 + offsetDays * 86400000);
  const p = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`, hour: d.getUTCHours() };
}

function buildMocks(opts: { ageHours?: number; status?: string } = {}) {
  const nowMs = Date.now();
  const hourMs = Math.floor((nowMs - (opts.ageHours || 0) * 3600000) / 3600000) * 3600000;
  const j = jstParts(0, hourMs);
  const observedAt = `${j.date}T${String(j.hour).padStart(2, "0")}:00:00+09:00`;
  const today = j.date;
  const yesterday = jstParts(-1, hourMs).date;
  const links: Record<string, unknown> = {};
  for (let id = 1; id <= MAX_ID; id++) {
    const k = id % 3;
    if (k === 1) {
      links[String(id)] = { station_id: "A1", station_name: "テスト近傍", station_name_en: "Test-Near", station_alt_m: 300, dist_km: 6.5, elev_diff_base_m: 120, elev_diff_top_m: 400, usable: true };
    } else if (k === 2) {
      links[String(id)] = { station_id: "A2", station_name: "テスト遠方", station_alt_m: 200, dist_km: 28.7, elev_diff_base_m: 50, elev_diff_top_m: 300, usable: true };
    } else {
      links[String(id)] = { station_id: "A1", station_name: "テスト近傍", station_alt_m: 300, dist_km: 80, elev_diff_base_m: 50, elev_diff_top_m: 300, usable: false };
    }
  }
  const latest = {
    observed_at: observedAt,
    status: opts.status || "ok",
    active_station_count: 300,
    stations: {
      A1: { name: "テスト近傍", snow: 0, snow_q: 0, snow1h: 0, snow6h: 3, snow24h: 12 },
      A2: { name: "テスト遠方", snow: 41, snow_q: 0, snow1h: null, snow6h: 1, snow24h: 5 },
    },
  };
  const recent = {
    observed_at: observedAt,
    today_date: today,
    yesterday_date: yesterday,
    observed_slot_hour: j.hour,
    days: {
      [yesterday]: { stations: { A1: { snowfall_cm: 7, hours_n: 24 }, A2: { snowfall_cm: 2, hours_n: 24 } } },
      [today]: { stations: { A1: { snowfall_cm: 0, hours_n: 4 }, A2: { snowfall_cm: 1, hours_n: 4 } } },
    },
  };
  return { links: { links }, latest, recent };
}

async function mockAmedas(page: Page, mocks: ReturnType<typeof buildMocks> | null) {
  await page.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|google-analytics/, (r) => r.abort());
  await page.route("**/data/amedas-snow-links.json*", (r) =>
    mocks ? r.fulfill({ json: mocks.links }) : r.fulfill({ status: 404, body: "" })
  );
  await page.route("**/data/amedas-snow-latest.json*", (r) =>
    mocks ? r.fulfill({ json: mocks.latest }) : r.fulfill({ status: 404, body: "" })
  );
  await page.route("**/data/amedas-snow-recent.json*", (r) =>
    mocks ? r.fulfill({ json: mocks.recent }) : r.fulfill({ status: 404, body: "" })
  );
  // 営業終了後の降雪（毎時ファイル）は tests/e2e/amedas-after-closing.spec.ts で確認する。ここでは無しにして既存の確認を安定させる。
  await page.route("**/data/amedas-snow-hourly.json*", (r) => r.fulfill({ status: 404, body: "" }));
}

/** 今日を選び、表示中カードの id を id%3 の種類ごとに返す（各種類 1 件以上あること）。 */
async function openToday(page: Page, pack: Pack) {
  await page.goto(pack.html, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => typeof (window as any).setTargetDayOffset === "function" && document.querySelectorAll("#resort-list .pw-card").length > 6,
    null,
    { timeout: 45_000 }
  );
  await page.evaluate(() => (window as any).setTargetDayOffset(0));
  const ids = await page.evaluate(() => {
    const out: Record<string, number | null> = { "0": null, "1": null, "2": null };
    document.querySelectorAll("#resort-list .pw-card").forEach((c) => {
      const id = Number((c as HTMLElement).id.replace("card-", ""));
      const k = String(id % 3);
      if (out[k] == null) out[k] = id;
    });
    return out;
  });
  expect(ids["0"], "a visible card with id%3===0").not.toBeNull();
  expect(ids["1"], "a visible card with id%3===1").not.toBeNull();
  expect(ids["2"], "a visible card with id%3===2").not.toBeNull();
  return { unusable: ids["0"] as number, primary: ids["1"] as number, reference: ids["2"] as number };
}

for (const pack of [JA, EN]) {
  test.describe(`amedas nearby (${pack.name})`, () => {
    test("shows station, elevation, distance, time and values on today's card", async ({ page }) => {
      await mockAmedas(page, buildMocks());
      const ids = await openToday(page, pack);
      const block = page.locator(`#card-${ids.primary} .amedas-nearby`);
      await expect(block).toHaveCount(1);
      await expect(block).toContainText(pack.label);
      await expect(block).toContainText(pack.near);
      if (pack.name === "EN") await expect(block).not.toContainText("テスト近傍");
      await expect(block).toContainText("300m");
      await expect(block).toContainText("6.5km");
      await expect(block).toHaveAttribute("data-amedas-tier", "primary");
      await expect(block).toContainText(/\d{2}:\d{2}/);
      await expect(block).toContainText(pack.credit);
      await expect(block).not.toContainText(pack.ref);
      // 0cm は欠測ではなく 0 として出る
      const cells = block.locator(".amedas-cell__v");
      await expect(cells.first()).toContainText("0");
      await expect(cells.first()).not.toHaveText(pack.none);
    });

    test("far station is flagged as reference; unusable link shows nothing", async ({ page }) => {
      await mockAmedas(page, buildMocks());
      const ids = await openToday(page, pack);
      const far = page.locator(`#card-${ids.reference} .amedas-nearby`);
      await expect(far).toHaveCount(1);
      await expect(far).toHaveAttribute("data-amedas-tier", "reference");
      await expect(far).toContainText(pack.ref);
      // 観測値が無い項目は 0 ではなく「—」
      await expect(far.locator(".amedas-cell--na").first()).toContainText(pack.none);
      await expect(page.locator(`#card-${ids.unusable} .amedas-nearby`)).toHaveCount(0);
    });

    test("not shown on future days", async ({ page }) => {
      await mockAmedas(page, buildMocks());
      const ids = await openToday(page, pack);
      await expect(page.locator(`#card-${ids.primary} .amedas-nearby`)).toHaveCount(1);
      await page.evaluate(() => (window as any).setTargetDayOffset(1));
      await expect(page.locator("#resort-list .amedas-nearby")).toHaveCount(0);
    });

    test("stale observation (>6h) shows no values", async ({ page }) => {
      await mockAmedas(page, buildMocks({ ageHours: 9 }));
      const ids = await openToday(page, pack);
      const block = page.locator(`#card-${ids.primary} .amedas-nearby`);
      // 更新待ち表示のみ、数値セルは出さない
      await expect(block.locator(".amedas-cell__v")).toHaveCount(0);
    });

    test("off-season / missing data hides the block", async ({ page }) => {
      await mockAmedas(page, buildMocks({ status: "offseason" }));
      await openToday(page, pack);
      await expect(page.locator("#resort-list .amedas-nearby")).toHaveCount(0);

      const page2 = await page.context().newPage();
      await mockAmedas(page2, null);
      await openToday(page2, pack);
      await expect(page2.locator("#resort-list .amedas-nearby")).toHaveCount(0);
      await page2.close();
    });

    test("does not change the powder score, snowfall or the powder-score order", async ({ page }) => {
      // 積雪深だけはアメダス実測に置き換わることがある（amedas-depth-priority.spec.ts）。
      // パウダースコア・降雪量・その並びは、アメダスの有無で変わらないこと。
      await mockAmedas(page, buildMocks());
      const ids = await openToday(page, pack);
      await expect(page.locator(`#card-${ids.primary} .amedas-nearby`)).toHaveCount(1);
      // 天気データは読み込み中でも増えるため、2回の計算は同期的に（await を挟まず）行う
      const { withData, withoutData } = await page.evaluate(() => {
        const snapshot = () => {
          const scores: Record<string, unknown> = {};
          const snow: Record<string, unknown> = {};
          RESORTS.forEach((r: any) => {
            const d = weatherCache[r.id];
            if (!d || d === "loading" || !d.snowfall_sum) return;
            const ps = calcPowderScore(d, r, 0);
            scores[r.id] = ps && ps.score;
            snow[r.id] = [getSnowfallAdjusted(d, r, 0), getSnowfallForDisplay(r.id, 0).cm];
          });
          sortMode = "powder";
          const order = getFiltered().map((r: any) => r.id);
          return { scores, snow, order };
        };
        const withData = snapshot();
        (window as any).AmedasNearby.setData({});
        const withoutData = snapshot();
        return { withData, withoutData };
      });
      expect(Object.keys(withoutData.scores).length).toBeGreaterThan(10);
      expect(withData).toEqual(withoutData);
    });

    test("map sheet shows the block on today", async ({ page }) => {
      await mockAmedas(page, buildMocks());
      const ids = await openToday(page, pack);
      await page.getByRole("button", { name: pack.toMap }).click();
      await expect(page.locator("#map.leaflet-container")).toBeVisible({ timeout: 20_000 });
      await page.evaluate((id) => (window as any).selectResort(id, { noMove: true }), ids.primary);
      await expect(page.locator("#map-detail-sheet")).toHaveClass(/map-detail-sheet--open/);
      await expect(page.locator("#map-detail-sheet .amedas-nearby")).toContainText(pack.near);
    });
  });
}
