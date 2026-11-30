#!/usr/bin/env node
/**
 * FocusView_FromRanking — JA/EN structural parity (ROADMAP 5-5).
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "../..");
const ja = fs.readFileSync(path.join(root, "index.html"), "utf8").replace(/\r\n/g, "\n");
const en = fs.readFileSync(path.join(root, "ski-powder-hunter-en.html"), "utf8").replace(/\r\n/g, "\n");

const pairs = [
  ["function openFocusFromRanking", "function openFocusFromRanking"],
  ["function openFocusFromMap", "function openFocusFromMap"],
  ["function buildFocusViewRankingBlock", "function buildFocusViewRankingBlock"],
  ["function setFocusBaMode", "function setFocusBaMode"],
  ["scripts/focus-view-ranking.js", "scripts/focus-view-ranking.js"],
  ["FocusViewRanking.initAfterRender", "FocusViewRanking.initAfterRender"],
  ["!useFocusRankingShell", "!useFocusRankingShell"],
  ["map-detail-sheet--focus-ranking", "map-detail-sheet--focus-ranking"],
  ["view-map--focus-ranking", "view-map--focus-ranking"],
  ["id=\"focus-day-chips\"", "id=\"focus-day-chips\""],
  ["b-glance__signal", "b-glance__signal"],
  ["--signal-go", "--signal-go"],
  ["gap:8px", "gap:8px"],
  ["[lang=\"en\"] .day-chips", "[lang=\"en\"] .day-chips"],
  ["--slot-w:76px", "--slot-w:76px"],
  ["scroll-snap-type:x mandatory", "scroll-snap-type:x mandatory"],
  ["FV_SLOT_UI_JA", "FV_SLOT_UI_EN"],
  ["FV_SLOT_ARIA_JA", "FV_SLOT_ARIA_EN"],
  ["prefers-reduced-motion", "prefers-reduced-motion"],
  ["min-height:44px", "min-height:44px"],
  ["btn-top-sm", "btn-top-sm"],
  ["showTopView()", "showTopView()"],
  ["recenterMapForFromMapDetail", "recenterMapForFromMapDetail"],
  ["getMobileMapSheetPaddingPx", "getMobileMapSheetPaddingPx"],
  [".leaflet-control-zoom{display:none!important}", ".leaflet-control-zoom{display:none!important}"],
  // 近くのアメダス実測（Stage 2）。表示専用で、JA/EN が同じ場所に出ること。
  ["scripts/amedas-nearby.js", "scripts/amedas-nearby.js"],
  ["function amedasNearbyHtml", "function amedasNearbyHtml"],
  ["AmedasNearby.renderFor(id, \"ja\")", "AmedasNearby.renderFor(id, \"en\")"],
  ["AmedasNearby.load()", "AmedasNearby.load()"],
  ["AmedasNearby.yesterdayMaxFor(", "AmedasNearby.yesterdayMaxFor("],
  ["function jmaSnowfallObsFresh", "function jmaSnowfallObsFresh"],
  // 気象庁の積雪深・日最深・降雪にも同じ 72 時間ガードを掛ける（JA/EN で同一）
  ["function jmaTimeFresh", "function jmaTimeFresh"],
  ["function jmaDepthMaxObsFresh", "function jmaDepthMaxObsFresh"],
  ["function jmaWithFreshDepth", "function jmaWithFreshDepth"],
  ["function getDisplaySnowDepth(resortId, jma, daily, resort){\n  jma = jmaWithFreshDepth(jma);", "function getDisplaySnowDepth(resortId, jma, daily, resort){\n  jma = jmaWithFreshDepth(jma);"],
  ["function getDepthForRanking(resortId, jma, daily, resort){\n  jma = jmaWithFreshDepth(jma);", "function getDepthForRanking(resortId, jma, daily, resort){\n  jma = jmaWithFreshDepth(jma);"],
  ["const jma = jmaRaw && jmaSnowfallObsFresh(jmaRaw) ? jmaRaw : null;", "const jma = jmaRaw && jmaSnowfallObsFresh(jmaRaw) ? jmaRaw : null;"],
  ["jma&&jma.depth_max_today_cm!=null&&jmaDepthMaxObsFresh(jma)", "jma&&jma.depth_max_today_cm!=null&&jmaDepthMaxObsFresh(jma)"],
  ["${targetDayOffset===0 ? amedasNearbyHtml(r.id) : \"\"}\n      ${stripHtml}", "${targetDayOffset===0 ? amedasNearbyHtml(r.id) : \"\"}\n      ${stripHtml}"],
  ["${dayChipsHtml}\n      ${targetDayOffset===0 ? amedasNearbyHtml(r.id) : \"\"}\n      ${l2Html}", "${dayChipsHtml}\n      ${targetDayOffset===0 ? amedasNearbyHtml(r.id) : \"\"}\n      ${l2Html}"],
  ["${targetDayOffset===0 ? amedasNearbyHtml(id) : \"\"}", "${targetDayOffset===0 ? amedasNearbyHtml(id) : \"\"}"],
  ["hourlyHtml + (targetDayOffset===0 ? amedasNearbyHtml(id) : \"\")", "hourlyHtml + (targetDayOffset===0 ? amedasNearbyHtml(id) : \"\")"],
];

// 順位・スコア系の関数は、アメダス実測を参照してはいけない（表示専用の約束）。
const forbidden = ["calcPowderScore", "getDepthForRanking", "getSnowfallAdjusted"];
for (const [label, src] of [["JA", ja], ["EN", en]]) {
  for (const name of forbidden) {
    const re = new RegExp("function " + name + "\\b[\\s\\S]*?\\n}\\n");
    const m = src.match(re);
    if (m && /AmedasNearby|amedasNearby/.test(m[0])) {
      console.error(`[FAIL] ${label}: ${name} must not read AMeDAS nearby data`);
      process.exit(1);
    }
  }
}

let failed = false;
for (const [jaToken, enToken] of pairs) {
  const inJa = ja.includes(jaToken);
  const inEn = en.includes(enToken);
  if (!inJa || !inEn) {
    console.error(`[FAIL] parity: JA=${inJa} EN=${inEn} — ${jaToken} / ${enToken}`);
    failed = true;
  }
}

if (failed) process.exit(1);
console.log("check-jp-en-sync: OK (" + pairs.length + " FocusView parity checks)");
