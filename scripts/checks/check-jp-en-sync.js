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
  ["scripts/lib/wind-bands-display.js", "scripts/lib/wind-bands-display.js"],
  ["WindBandsDisplay.sublineForListBar", "WindBandsDisplay.sublineForListBar"],
  ["WindBandsDisplay.captionMorningNote", "WindBandsDisplay.captionMorningNote"],
  ["function precipBarFillStyle", "function precipBarFillStyle"],
  ["function hourlyPrecipLegendHtml", "function hourlyPrecipLegendHtml"],
  ["hourlyPrecipLegendHtml(\"ja\")", "hourlyPrecipLegendHtml(\"en\")"],
  ["function amedasNearbyHtml", "function amedasNearbyHtml"],
  ["function snowOutlookHtml", "function snowOutlookHtml"],
  ["function observedSnowCm", "function observedSnowCm"],
  ['value="observed"', 'value="observed"'],
  ['value="overnight"', 'value="overnight"'],
  ['data-region="shutoken"', 'data-region="shutoken"'],
  ["scripts/lib/resort-operating-display.js", "scripts/lib/resort-operating-display.js"],
  ["scripts/lib/overnight-morning-snow.js", "scripts/lib/overnight-morning-snow.js"],
  ["function overnightSnowTotalCm", "function overnightSnowTotalCm"],
  ["ResortOperatingDisplay.operatingStatus", "ResortOperatingDisplay.operatingStatus"],
  ["let targetDayOffset = 0;", "let targetDayOffset = 0;"],
  ["function defaultTargetDayOffset", "function defaultTargetDayOffset"],
  ["function buildTopCardSortDisplay", "function buildTopCardSortDisplay"],
  ["function ensureTopSortMatchesDay", "function ensureTopSortMatchesDay"],
  ["AmedasNearby.renderFor(id, \"ja\")", "AmedasNearby.renderFor(id, \"en\")"],
  ["AmedasNearby.load()", "AmedasNearby.load()"],
  ["AmedasNearby.yesterdayMaxFor(", "AmedasNearby.yesterdayMaxFor("],
  ["AmedasNearby.afterTotalFor(", "AmedasNearby.afterTotalFor("],
  ["AmedasNearby.prevDayFor(", "AmedasNearby.prevDayFor("],
  ["function prevDayCloseCm(", "function prevDayCloseCm("],
  ["function prevDay24hCm(", "function prevDay24hCm("],
  ["function formatPrevDaySnowPairText(", "function formatPrevDaySnowPairText("],
  ["function markerSnowSourceBadge(", "function markerSnowSourceBadge("],
  ["scripts/lib/amedas-fusion.js", "scripts/lib/amedas-fusion.js"],
  ["prev_day_15_24_snow_cm_est", "prev_day_15_24_snow_cm_est"],
  ["function yesterdayDaySelectable(", "function yesterdayDaySelectable("],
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
  ["${snowOutlookHtml(r.id, daily, r)}\n      ${stripHtml}\n      <div class=\"pw-card-hourly-bands\" onclick=\"event.stopPropagation()\">${hourlyBandsHtml}</div>\n      <details class=\"pw-card-details\"", "${snowOutlookHtml(r.id, daily, r)}\n      ${stripHtml}\n      <div class=\"pw-card-hourly-bands\" onclick=\"event.stopPropagation()\">${hourlyBandsHtml}</div>\n      <details class=\"pw-card-details\""],
  ["<summary class=\"pw-card-details__summary\">週間グラフ・サマリー・付近アメダス</summary>", "<summary class=\"pw-card-details__summary\">Weekly chart · summary · nearby AMeDAS</summary>"],
  ["${weeklyBarsHtml}\n          ${summaryHtml}", "${weeklyBarsHtml}\n          ${summaryHtml}"],
  ["function ensureMapInitialized", "function ensureMapInitialized"],
  ["let gsiBasemapLayer", "let gsiBasemapLayer"],
  ["function initGsiReliefToggle", "function initGsiReliefToggle"],
  ["function syncGsiLayerOrder", "function syncGsiLayerOrder"],
  ["const GSI_RELIEF_MIN_ZOOM = 7", "const GSI_RELIEF_MIN_ZOOM = 7"],
  ["id=\"gsi-relief-checkbox\"", "id=\"gsi-relief-checkbox\""],
  ["id=\"btn-chrome-layers\"", "id=\"btn-chrome-layers\""],
  ["id=\"map-layers-sheet\"", "id=\"map-layers-sheet\""],
  ["id=\"map-layer-controls\"", "id=\"map-layer-controls\""],
  ["function initMapLayersSheet", "function initMapLayersSheet"],
  ["function mountMapLayerControls", "function mountMapLayerControls"],
  ["function initJmaMobileChromeButton", "function initJmaMobileChromeButton"],
  ["function writeJmaSnowKindMobilePreference", "function writeJmaSnowKindMobilePreference"],
  ["const JMA_SNOW_KIND_MOBILE_STORAGE_KEY", "const JMA_SNOW_KIND_MOBILE_STORAGE_KEY"],
  ["今後12時間", "Next 12h"],
  ["id=\"map-jma-active-hint\"", "id=\"map-jma-active-hint\""],
  ["function updateJmaActiveMapHint", "function updateJmaActiveMapHint"],
  ['value="12h"', 'value="12h"'],
  ['element: "snowf12h"', 'element: "snowf12h"'],
  ["function getJmaSnowProbeLookbackMin", "function getJmaSnowProbeLookbackMin"],
  [".basemap-gsi{filter:invert(1) hue-rotate(180deg) brightness(.88) contrast(.9)}", ".basemap-gsi{filter:invert(1) hue-rotate(180deg) brightness(.88) contrast(.9)}"],
  ['style="background:${c};border-color:rgba(255,255,255,0.42)"', 'style="background:${c};border-color:rgba(255,255,255,0.42)"'],
  ["function ensureMarkerForResort", "function ensureMarkerForResort"],
  ["id=\"map-prepare\"", "id=\"map-prepare\""],
  ["let markersOnMapSet", "let markersOnMapSet"],
  ["function shouldDeferTop10Render", "function shouldDeferTop10Render"],
  ["scripts/lib/top-render-guard.js", "scripts/lib/top-render-guard.js"],
  ["scripts/lib/jma-vpfd-prefetch.js", "scripts/lib/jma-vpfd-prefetch.js"],
  ["TopRenderGuard.isSuspended()", "TopRenderGuard.isSuspended()"],
  ["TopRenderGuard.enterRender()", "TopRenderGuard.enterRender()"],
  ["JmaVpfdPrefetch.afterTop10Paint(top10, getResortJmaClass10Code)", "JmaVpfdPrefetch.afterTop10Paint(top10, getResortJmaClass10Code)"],
  ["function getResortJmaClass10Code(resort)", "function getResortJmaClass10Code(resort)"],
  ["scripts/lib/resort-snow-metadata.js", "scripts/lib/resort-snow-metadata.js"],
  ["scripts/lib/target-day.js", "scripts/lib/target-day.js"],
  ["scripts/lib/safe-dom.js", "scripts/lib/safe-dom.js"],
  ["scripts/lib/decision-morning-wind.js", "scripts/lib/decision-morning-wind.js"],
  ["scripts/lib/top-favorites-compare.js", "scripts/lib/top-favorites-compare.js"],
  ["ResortSnowMetadata.forecastSnowElevationFactor", "ResortSnowMetadata.forecastSnowElevationFactor"],
  ["TargetDay.reconcileStoredTargetOffset", "TargetDay.reconcileStoredTargetOffset"],
  ["powder.targetDateIso", "powder.targetDateIso"],
  ["function renderFavoritesCompare", "function renderFavoritesCompare"],
  ["function toggleFavoriteResort", "function toggleFavoriteResort"],
  ["id=\"top-favorites-compare\"", "id=\"top-favorites-compare\""],
  ["scripts/lib/dialog-a11y.js", "scripts/lib/dialog-a11y.js"],
  ["scripts/lib/map-preview.js", "scripts/lib/map-preview.js"],
  ["scripts/lib/map-focus-charts.js", "scripts/lib/map-focus-charts.js"],
  ["function buildMapFocusChartsBundleForResort", "function buildMapFocusChartsBundleForResort"],
  ["MapFocusCharts.attachWindBandsFromHourly", "MapFocusCharts.attachWindBandsFromHourly"],
  ["map-focus-chart-card", "map-focus-chart-card"],
  ["popup-head-compact", "popup-head-compact"],
  ["const popupMaxW = 320", "const popupMaxW = 320"],
  ["id=\"map-pin-preview\"", "id=\"map-pin-preview\""],
  ["function attachMapMarkerHandlers", "function attachMapMarkerHandlers"],
  ["m.on(\"keypress\"", "m.on(\"keypress\""],
  ["function openMapPinPreview", "function openMapPinPreview"],
  ["function closeMapPinPreview", "function closeMapPinPreview"],
  ["MapPreview.buildAriaLabel", "MapPreview.buildAriaLabel"],
  ["DialogA11y.notifyOpen", "DialogA11y.notifyOpen"],
  ["DialogA11y.notifyClose", "DialogA11y.notifyClose"],
  ["function topCardActivate", "function topCardActivate"],
  ["scripts/lib/resort-search-match.js", "scripts/lib/resort-search-match.js"],
  ["function matchesSearchQueryResort", "function matchesSearchQueryResort"],
  ["ResortSearchMatch.matches", "ResortSearchMatch.matches"],
  ["function resortSearchMatchOpts", "function resortSearchMatchOpts"],
  ["scripts/lib/decision-card-display.js", "scripts/lib/decision-card-display.js"],
  ["scripts/lib/top-decision-card.js", "scripts/lib/top-decision-card.js"],
  ["scripts/lib/slot-card-display.js", "scripts/lib/slot-card-display.js"],
  ["const DECISION_CARD_TOP_ENABLED = true", "const DECISION_CARD_TOP_ENABLED = true"],
  ["const SLOT_CARD_ENABLED = true", "const SLOT_CARD_ENABLED = true"],
  ["function daySlotsForResort", "function daySlotsForResort"],
  ["function toggleTopSlotDetail", "function toggleTopSlotDetail"],
  ["function buildTopCardSlotHtml", "function buildTopCardSlotHtml"],
  ["function buildTopCardBodyBlockHtml", "function buildTopCardBodyBlockHtml"],
  ['fetch("data/day-slots.json")', 'fetch("data/day-slots.json")'],
  ["id=\"top-toolbar-updated\"", "id=\"top-toolbar-updated\""],
  ["top-toolbar-refresh-wrap", "top-toolbar-refresh-wrap"],
  ["top-official-note__detail-slot", "top-official-note__detail-slot"],
  ["top-toolbar-family", "top-toolbar-family"],
  ["function paintTopToolbarUpdated", "function paintTopToolbarUpdated"],
  ["function getTargetDayShortMd", "function getTargetDayShortMd"],
  ["function topSortShortLabelJa", "function topSortShortLabelEn"],
  ["let topUpdatedSample = null", "let topUpdatedSample = null"],
  [
    'hreflang="x-default" href="https://japowsearch.com/ski-powder-hunter-en.html"',
    'hreflang="x-default" href="https://japowsearch.com/ski-powder-hunter-en.html"',
  ],
  ["function buildTopCardDecisionHtml", "function buildTopCardDecisionHtml"],
  ["function topDecisionVpfdDoc", "function topDecisionVpfdDoc"],
  ["function topDecisionRainForCard", "function topDecisionRainForCard"],
  ["function topDecisionModelForecastCm", "function topDecisionModelForecastCm"],
  ['ev.target.closest("a,button")', 'ev.target.closest("a,button")'],
  ["${decisionHtml}", "${decisionHtml}"],
  ["scripts/lib/family-persona.js", "scripts/lib/family-persona.js"],
  ["function applyFamilyPoolFilter", "function applyFamilyPoolFilter"],
  ["function topRankingPoolResorts", "function topRankingPoolResorts"],
  ["function getRegionSnowfallForResorts", "function getRegionSnowfallForResorts"],
  ["getRegionSnowfallForResorts(i, railResorts)", "getRegionSnowfallForResorts(i, railResorts)"],
  ["return topRankingPoolResorts();", "return topRankingPoolResorts();"],
  ["function toggleTopFamilyFilter", "function toggleTopFamilyFilter"],
  ["powder.familyFilter", "powder.familyFilter"],
  ["id=\"btn-top-family\"", "id=\"btn-top-family\""],
  ["id=\"top-official-note-toggle\"", "id=\"top-official-note-toggle\""],
  ["top-official-note__toggle", "top-official-note__toggle"],
  ["top-official-note-detail", "top-official-note-detail"],
  ["const baseRankingPool = regionFiltered.filter(isRankingEligible)", "const baseRankingPool = regionFiltered.filter(isRankingEligible)"],
  ["applyFamilyPoolFilter(baseRankingPool)", "applyFamilyPoolFilter(baseRankingPool)"],
  ["let mapSheetMetaHtml", "let mapSheetMetaHtml"],
  ["FamilyPersona.isFamilyFriendly", "FamilyPersona.isFamilyFriendly"],
  ["function daySlotsStorageOffset", "function daySlotsStorageOffset"],
  ["eveningSlot: eveningSlot,", "eveningSlot: eveningSlot,"],
  ["dayOffset: targetDayOffset,", "dayOffset: targetDayOffset,"],
  ["MeasurementDisplay.detailSheetUnitsLegend", "MeasurementDisplay.detailSheetUnitsLegend"],
  ["detail-units-legend", "detail-units-legend"],
  ["MeasurementDisplay.formatSnowCm", "MeasurementDisplay.formatSnowCm"],
  ["aria-controls=\"top-region-modal\" aria-expanded=\"false\"", "aria-controls=\"top-region-modal\" aria-expanded=\"false\""],
  ["role=\"button\" tabindex=\"0\" onclick=\"topCardActivate", "role=\"button\" tabindex=\"0\" onclick=\"topCardActivate"],
  ["RANKING_EXCLUDE_IDS = new Set([218, 219, 220])", "RANKING_EXCLUDE_IDS = new Set([218, 219, 220])"],
  ["function isRankingEligible(r)", "function isRankingEligible(r)"],
  ["パウダーランキングの対象外", "not in the powder ranking pool"],
  ["家族向け（初級コース多め）に合うゲレンデがありません", "No family-friendly resorts match"],
  ["if(regionOnly.length===0)", "if(regionOnly.length===0)"],
  ["検索に一致するゲレンデがありません", "No resorts match your search."],
  [".date-btn{flex:0 0 auto;min-width:44px;min-height:44px", ".date-btn{flex:0 0 auto;min-width:44px;min-height:44px"],
  [".popup-day-tab{flex:1;min-width:0;min-height:44px", ".popup-day-tab{flex:1;min-width:0;min-height:44px"],
  [".popup-nav-btn{flex:1;min-height:44px", ".popup-nav-btn{flex:1;min-height:44px"],
  [".site-footer{margin:8px 12px 12px;padding:8px 10px;border-top:1px solid var(--border);font-size:12px", ".site-footer{margin:8px 12px 12px;padding:8px 10px;border-top:1px solid var(--border);font-size:12px"],
  ["function refreshAllDateRails", "function refreshAllDateRails"],
  ["function refreshMarkerIcons", "function refreshMarkerIcons"],
  ["refreshMarkers({scope:\"selection\"})", "refreshMarkers({scope:\"selection\"})"],
  ["mapChartsFm.snowHtml + mapChartsFm.tempHtml + snowOutlookHtml", "mapChartsFm.snowHtml + mapChartsFm.tempHtml + snowOutlookHtml"],
  ["${dayChipsHtml}\n      ${(targetDayOffset===0 || targetDayOffset===-1) ? amedasNearbyHtml(r.id) : \"\"}\n      ${l2Html}", "${dayChipsHtml}\n      ${(targetDayOffset===0 || targetDayOffset===-1) ? amedasNearbyHtml(r.id) : \"\"}\n      ${l2Html}"],
  ["${(targetDayOffset===0 || targetDayOffset===-1) ? amedasNearbyHtml(id) : \"\"}", "${(targetDayOffset===0 || targetDayOffset===-1) ? amedasNearbyHtml(id) : \"\"}"],
  ["glanceFromMapHtml + dayStripHtml + windNoteBlock + mapChartsFm.snowHtml", "glanceFromMapHtml + dayStripHtml + windNoteBlock + mapChartsFm.snowHtml"],
  ["function isYesterdayTarget(){ return targetDayOffset===-1; }", "function isYesterdayTarget(){ return targetDayOffset===-1; }"],
  ["function reopenMapDetailIfOpen(){", "function reopenMapDetailIfOpen(){"],
  ["if(dayOffset===-1) return null;", "if(dayOffset===-1) return null;"],
  ["data-day-offset=\"${off}\"", "data-day-offset=\"${off}\""],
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
