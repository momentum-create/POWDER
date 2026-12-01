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
  ["scripts/snow-outlook.js", "scripts/snow-outlook.js"],
  ["function precipBarFillStyle", "function precipBarFillStyle"],
  ["function hourlyPrecipLegendHtml", "function hourlyPrecipLegendHtml"],
  ["hourlyPrecipLegendHtml(\"ja\")", "hourlyPrecipLegendHtml(\"en\")"],
  ["function amedasNearbyHtml", "function amedasNearbyHtml"],
  ["function snowOutlookHtml", "function snowOutlookHtml"],
  ["function observedSnowCm", "function observedSnowCm"],
  ['value="observed"', 'value="observed"'],
  ["let targetDayOffset = 0;", "let targetDayOffset = 0;"],
  ["AmedasNearby.renderFor(id, \"ja\")", "AmedasNearby.renderFor(id, \"en\")"],
  ["AmedasNearby.load()", "AmedasNearby.load()"],
  ["AmedasNearby.yesterdayMaxFor(", "AmedasNearby.yesterdayMaxFor("],
  ["AmedasNearby.afterTotalFor(", "AmedasNearby.afterTotalFor("],
  ["AmedasNearby.prevDayFor(", "AmedasNearby.prevDayFor("],
  ["function jmaSnowfallObsFresh", "function jmaSnowfallObsFresh"],
  // 気象庁の積雪深・日最深・降雪にも同じ 72 時間ガードを掛ける（JA/EN で同一）
  ["function jmaTimeFresh", "function jmaTimeFresh"],
  ["function jmaDepthMaxObsFresh", "function jmaDepthMaxObsFresh"],
  ["function jmaWithFreshDepth", "function jmaWithFreshDepth"],
  // 積雪深は「気象庁の積雪観測点より近い primary のアメダス実測」を優先（JA/EN で同一）
  ["function pickDepthObservation", "function pickDepthObservation"],
  ["function jmaDepthRowShown", "function jmaDepthRowShown"],
  ["function getDisplaySnowDepth(resortId, jma, daily, resort){\n  jma = pickDepthObservation(resortId, jmaWithFreshDepth(jma));", "function getDisplaySnowDepth(resortId, jma, daily, resort){\n  jma = pickDepthObservation(resortId, jmaWithFreshDepth(jma));"],
  ["function getDepthForRanking(resortId, jma, daily, resort){\n  jma = pickDepthObservation(resortId, jmaWithFreshDepth(jma));", "function getDepthForRanking(resortId, jma, daily, resort){\n  jma = pickDepthObservation(resortId, jmaWithFreshDepth(jma));"],
  ["const jma = jmaRaw && jmaSnowfallObsFresh(jmaRaw) ? jmaRaw : null;", "const jma = jmaRaw && jmaSnowfallObsFresh(jmaRaw) ? jmaRaw : null;"],
  ["${jmaDepthRowShown(r.id, jma) ?", "${jmaDepthRowShown(r.id, jma) ?"],
  ["${jmaDepthRowShown(id, jma) ?", "${jmaDepthRowShown(id, jma) ?"],
  ["${snowOutlookHtml(r.id, daily, r)}\n      ${targetDayOffset===0 ? amedasNearbyHtml(r.id) : \"\"}\n      ${stripHtml}", "${snowOutlookHtml(r.id, daily, r)}\n      ${targetDayOffset===0 ? amedasNearbyHtml(r.id) : \"\"}\n      ${stripHtml}"],
  ["snowOutlookHtml(id, daily, r) + hourlyHtml", "snowOutlookHtml(id, daily, r) + hourlyHtml"],
  ["${dayChipsHtml}\n      ${targetDayOffset===0 ? amedasNearbyHtml(r.id) : \"\"}\n      ${l2Html}", "${dayChipsHtml}\n      ${targetDayOffset===0 ? amedasNearbyHtml(r.id) : \"\"}\n      ${l2Html}"],
  ["${targetDayOffset===0 ? amedasNearbyHtml(id) : \"\"}", "${targetDayOffset===0 ? amedasNearbyHtml(id) : \"\"}"],
  ["hourlyHtml + (targetDayOffset===0 ? amedasNearbyHtml(id) : \"\")", "hourlyHtml + (targetDayOffset===0 ? amedasNearbyHtml(id) : \"\")"],
];

// パウダースコア・降雪量の関数は、アメダス実測を参照してはいけない。
// アメダスを積雪深に使う入口は pickDepthObservation の1か所だけ。
const forbidden = ["calcPowderScore", "getSnowfallAdjusted", "getSnowfallForDisplay"];
for (const [label, src] of [["JA", ja], ["EN", en]]) {
  for (const name of forbidden) {
    const re = new RegExp("function " + name + "\\b[\\s\\S]*?\\n}\\n");
    const m = src.match(re);
    if (!m) {
      console.error(`[FAIL] ${label}: function ${name} not found (guard would be vacuous)`);
      process.exit(1);
    }
    if (/AmedasNearby|amedasNearby|pickDepthObservation/.test(m[0])) {
      console.error(`[FAIL] ${label}: ${name} must not read AMeDAS nearby data`);
      process.exit(1);
    }
  }
  const entry = (src.match(/AmedasNearby\.depthObservationFor\(/g) || []).length;
  if (entry !== 1) {
    console.error(`[FAIL] ${label}: AmedasNearby.depthObservationFor must be called in exactly one place (found ${entry})`);
    process.exit(1);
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
