"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

function read(name) {
  return fs.readFileSync(path.join(__dirname, "..", name), "utf8");
}

test("phase1: JA/EN share sort/day helpers", () => {
  const ja = read("index.html");
  const en = read("ski-powder-hunter-en.html");
  for (const fn of [
    "defaultTargetDayOffset",
    "observedSortAllowedForDay",
    "ensureTopSortMatchesDay",
    "buildTopCardSortDisplay",
  ]) {
    assert.match(ja, new RegExp(`function ${fn}`));
    assert.match(en, new RegExp(`function ${fn}`));
  }
});

test("phase1: observed sort gated to yesterday and today", () => {
  const html = read("index.html");
  assert.match(html, /obsOpt\) obsOpt\.disabled = !observedSortAllowedForDay\(\)/);
  assert.match(html, /if\(targetDayOffset>=1\) return null;/);
});

test("phase2.1: JA/EN load measurement-display helper", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    assert.match(read(f), /scripts\/lib\/measurement-display\.js/);
  }
});

test("yesterday dual snow: JA/EN load yesterday-snow-display", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /scripts\/lib\/yesterday-snow-display\.js/);
    assert.match(html, /YesterdaySnowDisplay\.topCardScoreHtml/);
  }
});

test("phase3.1: JA/EN VPFD prefetch suspends nested renderTop10", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /scripts\/lib\/top-render-guard\.js/);
    assert.match(html, /scripts\/lib\/jma-vpfd-prefetch\.js/);
    assert.match(html, /TopRenderGuard\.enterRender\(\)/);
    assert.match(html, /TopRenderGuard\.leaveRender\(\)/);
    assert.match(html, /JmaVpfdPrefetch\.afterTop10Paint\(top10, getResortJmaClass10Code\)/);
    assert.match(html, /TopRenderGuard\.isSuspended\(\)/);
  }
});

test("phase3.0: decision card spec exists and TOP is enabled safely", () => {
  const spec = read("docs/DECISION-CARD-SPEC.md");
  assert.match(spec, /629528ac/);
  assert.match(spec, /decision-card-display\.js/);
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /DECISION_CARD_TOP_ENABLED\s*=\s*true/);
    assert.match(html, /scripts\/lib\/top-decision-card\.js/);
    assert.match(html, /function buildTopCardDecisionHtml/);
    assert.doesNotMatch(html, /buildDecisionCardModel\s*\(/);
  }
});

test("phase3.2: JA/EN forecast snow scale via ResortSnowMetadata", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /scripts\/lib\/resort-snow-metadata\.js/);
    assert.match(html, /ResortSnowMetadata\.forecastSnowElevationFactor/);
  }
});

test("phase3.3–3.8: JA/EN target day, favorites, morning wind libs", () => {
  const libs = [
    "target-day.js",
    "safe-dom.js",
    "decision-morning-wind.js",
    "observed-overnight-display.js",
    "top-favorites-compare.js",
  ];
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    for (const lib of libs) {
      assert.match(html, new RegExp(`scripts/lib/${lib.replace(".", "\\.")}`));
    }
    assert.match(html, /powder\.targetDateIso/);
    assert.match(html, /TargetDay\.reconcileStoredTargetOffset/);
    assert.match(html, /top-favorites-compare/);
    assert.match(html, /function renderFavoritesCompare/);
    assert.match(html, /function toggleFavoriteResort/);
  }
});

test("phase2.6: JA/EN load weather-cache-compact and seed skips meta keys", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /scripts\/lib\/weather-cache-compact\.js/);
    assert.match(html, /_hourly_time/);
    assert.match(html, /_daily_time/);
  }
});

test("ranking pool excludes Sayama and Snova (218–220)", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /RANKING_EXCLUDE_IDS = new Set\(\[218, 219, 220\]\)/);
    assert.match(html, /function isRankingEligible\(r\)/);
    assert.match(html, /const baseRankingPool = regionFiltered\.filter\(isRankingEligible\)/);
    assert.match(html, /applyFamilyPoolFilter\(baseRankingPool\)/);
    const mq = html.match(/function matchesSearchQuery\(r\)[\s\S]{0,400}/);
    assert.ok(mq, "matchesSearchQuery");
    assert.doesNotMatch(mq[0], /isRankingEligible/);
  }
  assert.match(read("index.html"), /パウダーランキングの対象外/);
  assert.match(read("ski-powder-hunter-en.html"), /not in the powder ranking pool/);
});

test("phase1.8: TOP official note compact with expand control", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /id="top-official-note-toggle"/);
    assert.match(html, /top-official-note__toggle/);
    assert.match(html, /id="top-official-note-detail"/);
    assert.match(html, /min-height:44px/);
  }
});

test("phase4.4: family persona filter on TOP ranking", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /scripts\/lib\/family-persona\.js/);
    assert.match(html, /function applyFamilyPoolFilter/);
    assert.match(html, /function topRankingPoolResorts/);
    assert.match(html, /powder\.familyFilter/);
    assert.match(html, /id="btn-top-family"/);
    assert.match(html, /const baseRankingPool = regionFiltered\.filter\(isRankingEligible\)/);
    assert.match(html, /applyFamilyPoolFilter\(baseRankingPool\)/);
    assert.match(html, /getRegionSnowfallForResorts\(i, railResorts\)/);
  }
});

test("phase4.5: detail sheet units via MeasurementDisplay", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /MeasurementDisplay\.detailSheetUnitsLegend/);
    assert.match(html, /detail-units-legend/);
    assert.match(html, /MeasurementDisplay\.formatSnowCm/);
  }
});

test("phase4.3: JA/EN resort search match lib and helpers", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /scripts\/lib\/resort-search-match\.js/);
    assert.match(html, /function matchesSearchQueryResort/);
    assert.match(html, /ResortSearchMatch\.matches/);
  }
  const ja = read("index.html");
  assert.match(ja, /resort-names-en\.js/);
  assert.match(ja, /wanakana@5\.3\.1/);
  assert.match(ja, /ローマ字/);
});

test("phase4.2: JA/EN 44px targets and 12px floor on key controls", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /\.date-btn\{[^}]*min-height:44px/);
    assert.match(html, /\.popup-day-tab\{[^}]*min-height:44px/);
    assert.match(html, /\.popup-nav-btn\{[^}]*min-height:44px/);
    assert.match(html, /\.site-footer\{[^}]*font-size:12px/);
  }
});

test("map pin preview: JA/EN shared lib and handlers", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /scripts\/lib\/map-preview\.js/);
    assert.match(html, /function attachMapMarkerHandlers/);
    assert.match(html, /id="map-pin-preview"/);
    assert.match(html, /MapPreview\.buildAriaLabel/);
  }
});

test("phase4.1: JA/EN dialog a11y and TOP card keyboard", () => {
  for (const f of ["index.html", "ski-powder-hunter-en.html"]) {
    const html = read(f);
    assert.match(html, /scripts\/lib\/dialog-a11y\.js/);
    assert.match(html, /DialogA11y\.notifyOpen/);
    assert.match(html, /DialogA11y\.notifyClose/);
    assert.match(html, /function topCardActivate/);
    assert.match(html, /btn-top-area" aria-haspopup="dialog"[^>]*aria-expanded="false"/);
    assert.match(html, /role="button" tabindex="0" onclick="topCardActivate/);
  }
});

test("phase1: yesterday chip snow uses offset 0 only", () => {
  const html = read("index.html");
  assert.match(html, /getRegionPrevDaySnowForResorts\(0, railResorts\)/);
  assert.doesNotMatch(html, /prevSnowDayOff = targetDayOffset/);
});