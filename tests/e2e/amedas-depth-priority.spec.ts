import { test, expect, type Page } from "@playwright/test";

/**
 * 積雪深は、気象庁の積雪観測点より近い（15km・標高差400m以内の）最新アメダス実測があればそちらを使う。
 * 気象庁側が遠い/無い/古いときの置き換え、近いときは気象庁を維持、アメダスが古いときは気象庁、を確認する。
 * 日英ページで同じ結果になること。
 */

const PAGES = [
  { name: "JA", html: "/", amLabel: "アメダス実測", jmaLabel: "近隣気象庁観測値" },
  { name: "EN", html: "/ski-powder-hunter-en.html", amLabel: "AMeDAS", jmaLabel: "Nearby JMA" },
];

const MAX_ID = 3000;

function mocks(ageHours: number) {
  const hourMs = Math.floor((Date.now() - ageHours * 3600000) / 3600000) * 3600000;
  const jst = (ms: number) => new Date(ms + 9 * 3600000);
  const p = (n: number) => String(n).padStart(2, "0");
  const d = jst(hourMs);
  const today = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  const observedAt = `${today}T${p(d.getUTCHours())}:00:00+09:00`;
  const links: Record<string, unknown> = {};
  for (let id = 1; id <= MAX_ID; id++) {
    links[String(id)] = { station_id: "A1", station_name: "テスト近傍", station_name_en: "Test-Near", station_alt_m: 300, dist_km: 6.5, elev_diff_base_m: 100, elev_diff_top_m: 300, usable: true };
  }
  return {
    links: { links },
    latest: { observed_at: observedAt, status: "ok", active_station_count: 300, stations: { A1: { name: "テスト近傍", snow: 5, snow_q: 0, snow1h: 0, snow6h: 0, snow24h: 0 } } },
    recent: { observed_at: observedAt, today_date: today, yesterday_date: today, observed_slot_hour: d.getUTCHours(), days: { [today]: { stations: { A1: { snow_max_cm: 8, snowfall_cm: 0, hours_n: 6 } } } } },
  };
}

async function open(page: Page, html: string, ageHours: number) {
  const m = mocks(ageHours);
  await page.route(/fonts\.(googleapis|gstatic)\.com|googletagmanager|google-analytics/, (r) => r.abort());
  await page.route("**/data/amedas-snow-links.json*", (r) => r.fulfill({ json: m.links }));
  await page.route("**/data/amedas-snow-latest.json*", (r) => r.fulfill({ json: m.latest }));
  await page.route("**/data/amedas-snow-recent.json*", (r) => r.fulfill({ json: m.recent }));
  await page.goto(html, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => typeof (window as any).pickDepthObservation === "function" && typeof RESORTS !== "undefined" && RESORTS.length > 10,
    null,
    { timeout: 45_000 }
  );
  // アメダスの読み込み完了を待つ
  await page.waitForFunction(() => {
    const r = RESORTS[0];
    return !!r && (AmedasNearby as any).forResort(r.id) != null;
  }, null, { timeout: 15_000 });
}

for (const p of PAGES) {
  test.describe(`amedas depth priority (${p.name})`, () => {
    test("nearer AMeDAS replaces a far / missing / stale JMA depth; near JMA is kept", async ({ page }) => {
      await open(page, p.html, 0);
      const res = await page.evaluate(() => {
        const r = RESORTS.find((x: any) => !usePublishedSnow(x.id));
        const now = new Date().toISOString();
        const jma = (dist: number, depth: number | null = 17) => ({
          depth_cm: depth, depth_max_today_cm: depth, station_name: "遠いJMA", station_no: "1",
          observed_at: now, depth_max_observed_at: now, dist_km: dist,
        });
        const far = jma(40);
        const near = jma(3);
        const out: any = {};
        out.farPicked = pickDepthObservation(r.id, far).source;
        out.nearKept = pickDepthObservation(r.id, near) === near;
        out.noneFallsToAmedas = pickDepthObservation(r.id, null).source;
        out.noDepthFallsToAmedas = pickDepthObservation(r.id, jma(3, null)).source;
        out.farLabel = getDisplaySnowDepth(r.id, far, "loading", r).sourceLabel;
        out.nearLabel = getDisplaySnowDepth(r.id, near, "loading", r).sourceLabel;
        // 気象庁の遠い値(17)ではなくアメダス(日最大8)が順位用の深さになる
        out.rankFar = getDepthForRanking(r.id, far, "loading", r);
        out.rankAm = getDepthForRanking(r.id, null, "loading", r);
        out.rankNear = getDepthForRanking(r.id, near, "loading", r);
        out.rowFar = jmaDepthRowShown(r.id, far);
        out.rowNear = jmaDepthRowShown(r.id, near);
        return out;
      });
      expect(res.farPicked).toBe("amedas");
      expect(res.nearKept).toBe(true);
      expect(res.noneFallsToAmedas).toBe("amedas");
      expect(res.noDepthFallsToAmedas).toBe("amedas");
      expect(res.farLabel).toBe(p.amLabel);
      expect(res.nearLabel).toBe(p.jmaLabel);
      expect(res.rankFar).toBe(res.rankAm);
      expect(res.rankNear).not.toBe(res.rankAm);
      expect(res.rowFar).toBe(false);
      expect(res.rowNear).toBe(true);
    });

    test("stale AMeDAS (>6h) does not replace JMA", async ({ page }) => {
      await open(page, p.html, 9);
      const res = await page.evaluate(() => {
        const r = RESORTS.find((x: any) => !usePublishedSnow(x.id));
        const now = new Date().toISOString();
        const far = { depth_cm: 17, depth_max_today_cm: 17, station_name: "遠いJMA", station_no: "1", observed_at: now, depth_max_observed_at: now, dist_km: 40 };
        return { kept: pickDepthObservation(r.id, far) === far, none: pickDepthObservation(r.id, null) === null };
      });
      expect(res.kept).toBe(true);
      expect(res.none).toBe(true);
    });
  });
}
