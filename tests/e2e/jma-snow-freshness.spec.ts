import { test, expect, type Page } from "@playwright/test";

/**
 * 気象庁（jma-snow.json）の観測は 72 時間を超えたら、積雪深・日最深・降雪のいずれも
 * 表示と順位計算から外し、モデル推定に戻すこと（日英ページ共通）。
 */

const PAGES = [
  { name: "JA", html: "/" },
  { name: "EN", html: "/ski-powder-hunter-en.html" },
];

const HOUR = 3600 * 1000;

async function ready(page: Page, html: string) {
  await page.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|google-analytics/, (r) => r.abort());
  // アメダス実測は積雪深の優先元になるため、この検証では無効にする（本番データが新しくなっても結果が変わらないように）
  await page.route("**/data/amedas-snow-*.json*", (r) => r.fulfill({ status: 404, body: "" }));
  await page.goto(html, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => typeof (window as any).getDepthForRanking === "function" && typeof RESORTS !== "undefined" && RESORTS.length > 10,
    null,
    { timeout: 45_000 }
  );
}

for (const p of PAGES) {
  test.describe(`jma snow freshness (${p.name})`, () => {
    test("depth: 72h boundary decides whether JMA depth is used", async ({ page }) => {
      await ready(page, p.html);
      const res = await page.evaluate((hour) => {
        const iso = (hoursAgo: number) => new Date(Date.now() - hoursAgo * hour).toISOString();
        // 公表値を使うゲレンデは対象外なので、使っていない最初のゲレンデを選ぶ
        const r = RESORTS.find((x: any) => !usePublishedSnow(x.id));
        const mk = (hoursAgo: number) => ({
          depth_cm: 40, depth_max_today_cm: 45, station_name: "T", station_no: "0",
          observed_at: iso(hoursAgo), depth_max_observed_at: iso(hoursAgo), dist_km: 3,
        });
        const out: any = {};
        for (const [k, h] of [["fresh", 1], ["edge71", 71], ["stale73", 73]] as const) {
          const jma = mk(h);
          out[k] = {
            disp: getDisplaySnowDepth(r.id, jma, "loading", r).depthCm,
            rank: getDepthForRanking(r.id, jma, "loading", r),
            dispLabel: getDisplaySnowDepth(r.id, jma, "loading", r).sourceLabel,
          };
        }
        // 現在値だけ古く、日最深だけ新しい場合は日最深だけが生きる
        const mixed = Object.assign(mk(100), { depth_max_observed_at: iso(2) });
        out.mixed = { rank: getDepthForRanking(r.id, mixed, "loading", r) };
        // 入力は書き換えない
        const orig = mk(100);
        getDepthForRanking(r.id, orig, "loading", r);
        out.inputUntouched = orig.depth_cm === 40 && orig.depth_max_today_cm === 45;
        return out;
      }, HOUR);

      expect(res.fresh.disp).not.toBeNull();
      expect(res.fresh.rank).not.toBeNull();
      expect(res.fresh.dispLabel).toBeTruthy();
      expect(res.edge71.disp).not.toBeNull();
      expect(res.edge71.rank).not.toBeNull();
      expect(res.stale73.disp).toBeNull();
      expect(res.stale73.rank).toBeNull();
      expect(res.stale73.dispLabel).toBeNull();
      expect(res.mixed.rank).not.toBeNull();
      expect(res.inputUntouched).toBe(true);
    });

    test("snowfall: stale JMA observation is not used as observed snowfall", async ({ page }) => {
      await ready(page, p.html);
      const res = await page.evaluate((hour) => {
        const iso = (hoursAgo: number) => new Date(Date.now() - hoursAgo * hour).toISOString();
        const r = RESORTS.find((x: any) => !usePublishedSnow(x.id));
        const old = jmaSnowCache;
        const out: any = {};
        try {
          jmaSnowCache = Object.assign({}, old, {
            [r.id]: {
              depth_cm: 40, station_name: "T", station_no: "0", observed_at: iso(100), dist_km: 2,
              snowfall_3h_cm: 9, snowfall_3h_observed_at: iso(100),
              snowfall_24h_cm: 30, snowfall_24h_observed_at: iso(100),
            },
          });
          const s = getSnowfallForDisplay(r.id, 0);
          out.staleSource = s.source;
          out.staleCm = s.cm;
        } finally {
          jmaSnowCache = old;
        }
        return out;
      }, HOUR);
      expect(res.staleSource).not.toBe("jma_observed");
      expect(res.staleCm).not.toBe(30);
    });

    test("日最深 / max-depth rows are hidden when stale", async ({ page }) => {
      await ready(page, p.html);
      await page.waitForFunction(() => document.querySelectorAll("#resort-list .pw-card").length > 6, null, { timeout: 45_000 });
      const html = await page.evaluate((hour) => {
        const iso = (hoursAgo: number) => new Date(Date.now() - hoursAgo * hour).toISOString();
        // 画面に出ているカードから選ぶ（その日のランキングに入るゲレンデは天気キャッシュで変わる）
        const shown = Array.from(document.querySelectorAll("#resort-list .pw-card")).map((c) => Number((c as HTMLElement).id.replace("card-", "")));
        const r = RESORTS.find((x: any) => shown.includes(x.id) && !usePublishedSnow(x.id));
        const old = jmaSnowCache;
        const out: any = {};
        try {
          for (const [k, h] of [["fresh", 1], ["stale", 100]] as const) {
            jmaSnowCache = Object.assign({}, old, {
              [r.id]: { depth_cm: 40, depth_max_today_cm: 45, station_name: "T", station_no: "0", observed_at: iso(h), depth_max_observed_at: iso(h), dist_km: 2 },
            });
            renderList();
            const card = document.querySelector(`#card-${r.id}`);
            out[k] = card ? card.innerHTML.includes("45cm") : null;
          }
        } finally {
          jmaSnowCache = old;
        }
        out.id = r.id;
        return out;
      }, HOUR);
      expect(html.fresh).toBe(true);
      expect(html.stale).toBe(false);
    });
  });
}
