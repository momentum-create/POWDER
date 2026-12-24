/**
 * フェーズ2.1: 欠測と 0・「なし」表現を分離する共通ヘルパ。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.MeasurementDisplay = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function finiteOrNull(v) {
    if (v == null || v === "") return null;
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  /** 風弱い順: 欠測は末尾、0 は有効な弱風 */
  function windSortKey(kmh) {
    const w = finiteOrNull(kmh);
    return w != null ? w : 9999;
  }

  function formatWindKmh(kmh, isJa) {
    const w = finiteOrNull(kmh);
    if (w == null) return "—";
    return isJa ? `${Math.round(w)}km/h` : `${Math.round(w)} km/h`;
  }

  function formatWindMsFromKmh(kmh, isJa) {
    const w = finiteOrNull(kmh);
    if (w == null) return "—";
    const ms = Math.round((w / 3.6) * 10) / 10;
    return isJa ? `${ms}m/s` : `${ms} m/s`;
  }

  /** Phase 4.5: detail sheet snow amount (spaced=true for focus chips). */
  function formatSnowCm(cm, isJa, spaced) {
    const n = finiteOrNull(cm);
    if (n == null) return "—";
    const v =
      Math.abs(n) >= 10 || Number.isInteger(n)
        ? String(Math.round(n))
        : Number(n).toFixed(1);
    if (spaced) return `${v} cm`;
    return isJa ? `${v}cm` : `${v} cm`;
  }

  function formatTempC(c, isJa) {
    const t = finiteOrNull(c);
    if (t == null) return "—";
    return `${Math.round(t)}°C`;
  }

  function formatTempRangeC(minC, maxC, isJa) {
    const lo = finiteOrNull(minC);
    const hi = finiteOrNull(maxC);
    if (lo == null && hi == null) return "—";
    if (lo != null && hi != null) return `${formatTempC(lo, isJa)} / ${formatTempC(hi, isJa)}`;
    return lo != null ? formatTempC(lo, isJa) : formatTempC(hi, isJa);
  }

  function detailSheetUnitsLegend(isJa) {
    const text = isJa
      ? "単位: 降雪・積雪 cm、風 km/h、気温 °C"
      : "Units: snowfall & depth cm, wind km/h, temp °C";
    return `<p class="detail-units-legend" id="detail-units-legend">${text}</p>`;
  }

  function hasHourlyRainSeries(daily) {
    return Array.isArray(daily?.hourly_rain) && daily.hourly_rain.length > 0;
  }

  function hasHourlySnowSeries(daily) {
    return Array.isArray(daily?.hourly_snowfall) && daily.hourly_snowfall.length > 0;
  }

  const RAIN_LABELS_JA = ["雪主体", "雨混じり", "ほぼ雨"];
  const RAIN_LABELS_EN = ["snow-heavy", "mixed", "rain-heavy"];

  function rainRiskLabel(level, rainDataKnown, isJa) {
    if (!rainDataKnown) return isJa ? "—" : "—";
    const i = finiteOrNull(level);
    if (i == null || i < 0) return "—";
    const arr = isJa ? RAIN_LABELS_JA : RAIN_LABELS_EN;
    return arr[i] != null ? arr[i] : "—";
  }

  const WIND_LABELS_JA = ["ほぼ無風", "弱め", "やや強", "強め"];
  const WIND_LABELS_EN = ["calm", "light", "moderate", "strong"];

  function windLevelLabel(levelIndex, windKnown, isJa) {
    if (!windKnown || levelIndex == null) return "—";
    const arr = isJa ? WIND_LABELS_JA : WIND_LABELS_EN;
    return arr[levelIndex] != null ? arr[levelIndex] : "—";
  }

  return {
    finiteOrNull,
    windSortKey,
    formatWindKmh,
    formatWindMsFromKmh,
    formatSnowCm,
    formatTempC,
    formatTempRangeC,
    detailSheetUnitsLegend,
    hasHourlyRainSeries,
    hasHourlySnowSeries,
    rainRiskLabel,
    windLevelLabel,
  };
});