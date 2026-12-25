/**
 * W2: wind_bands（今日・明日×5帯）を時間帯バーの下に表示。
 * wind_bands[0]=offset0, [1]=offset1。帯は 0–5 / 6–10 / … / 21–24 時の 10m最大・突風最大（km/h）。
 */
(function (global) {
  "use strict";

  /** 棒配列における「当日5帯」の先頭インデックス（前日観測2本の後） */
  var DAY_BAND_START = 2;

  /**
   * wind_bands[0..1] align with daily.snowfall_sum row 0..1, which shift +1 when the
   * cache has 8 days (yesterday row prepended). Match getDayIndex offset logic.
   */
  function windBandStoreIndex(daily, dayOffset) {
    if (dayOffset < 0 || dayOffset > 1) return null;
    var shift = 0;
    if (
      daily &&
      daily.snowfall_sum &&
      daily.snowfall_sum.length > 7
    ) {
      shift = 1;
    }
    var idx = dayOffset + shift;
    if (idx < 0 || idx > 1) return null;
    return idx;
  }

  function bandAt(daily, dayOffset, bandIdx) {
    if (!daily || !Array.isArray(daily.wind_bands)) return null;
    if (bandIdx < 0 || bandIdx > 4) return null;
    var storeIdx = windBandStoreIndex(daily, dayOffset);
    if (storeIdx == null) return null;
    var day = daily.wind_bands[storeIdx];
    if (!day || !day[bandIdx]) return null;
    return day[bandIdx];
  }

  /**
   * @param segIndex 0..1=観測前日, 2..6=当日5帯, 7=翌0–5（任意）
   */
  function bandForSegmentIndex(daily, targetDayOffset, segIndex, totalSegs) {
    if (segIndex < DAY_BAND_START) return null;
    var dayIdx = segIndex - DAY_BAND_START;
    if (dayIdx >= 0 && dayIdx < 5) {
      return bandAt(daily, targetDayOffset, dayIdx);
    }
    if (dayIdx === 5 && totalSegs > DAY_BAND_START + 5 && targetDayOffset === 0) {
      return bandAt(daily, 1, 0);
    }
    return null;
  }

  function isMorningBand(segIndex) {
    return segIndex === DAY_BAND_START + 1;
  }

  /** 主表示: 明日6–10時（offset 1, band 1） */
  function tomorrowMorningBand(daily) {
    return bandAt(daily, 1, 1);
  }

  function formatSubline(band, isJa, highlight) {
    if (!band) return "";
    var ws = band.wind_speed_10m_max;
    var gust = band.wind_gusts_10m_max;
    if (ws == null && gust == null) return "";
    var wsTxt = ws != null ? String(Math.round(ws)) : "—";
    var gustPart =
      gust != null
        ? isJa
          ? "·突" + Math.round(gust)
          : "·G" + Math.round(gust)
        : "";
    var cls =
      "hourly-snow-bar-wind" + (highlight ? " is-morning-wind" : "");
    var title = isJa
      ? "予報 10m最大 " +
        wsTxt +
        "km/h" +
        (gust != null ? " 突風" + Math.round(gust) + "km/h" : "") +
        "（参考）"
      : "Forecast max 10m " +
        wsTxt +
        " km/h" +
        (gust != null ? ", gust " + Math.round(gust) : "") +
        " (ref.)";
    var label = isJa ? "風" : "W";
    return (
      '<div class="' +
      cls +
      '" title="' +
      title.replace(/"/g, "&quot;") +
      '">' +
      label +
      wsTxt +
      gustPart +
      "</div>"
    );
  }

  function sublineForSegmentIndex(daily, targetDayOffset, segIndex, totalSegs, isJa) {
    var band = bandForSegmentIndex(daily, targetDayOffset, segIndex, totalSegs);
    if (!band) return "";
    var hi = targetDayOffset === 1 && isMorningBand(segIndex);
    return formatSubline(band, isJa, hi);
  }

  function sublineForListBar(daily, targetDayOffset, barIndex, dayStartIdx, nextStartIdx, isJa) {
    if (barIndex < dayStartIdx) return "";
    var segIndex = -1;
    var totalSegs =
      nextStartIdx >= 0 ? nextStartIdx + 1 : dayStartIdx + 5;
    if (barIndex >= dayStartIdx && barIndex < dayStartIdx + 5) {
      segIndex = DAY_BAND_START + (barIndex - dayStartIdx);
    } else if (nextStartIdx >= 0 && barIndex === nextStartIdx) {
      segIndex = DAY_BAND_START + 5;
    } else return "";
    return sublineForSegmentIndex(
      daily,
      targetDayOffset,
      segIndex,
      totalSegs,
      isJa,
    );
  }

  function captionMorningNote(daily, targetDayOffset, isJa) {
    if (targetDayOffset < 0 || targetDayOffset > 1) return "";
    var b = tomorrowMorningBand(daily);
    if (!b || b.wind_speed_10m_max == null) return "";
    var ws = Math.round(b.wind_speed_10m_max);
    if (ws < 15) return "";
    var liftHint = isJa
      ? "明日6–10時 予想風 約" +
        ws +
        "km/h — リフト運行は公式情報で要確認（本数値は運休を意味しません）"
      : "Tomorrow 6–10am ~" +
        ws +
        " km/h forecast — check official lift info (not a closure prediction)";
    return (
      ' <span class="hourly-wind-op-note" title="' +
      (isJa ? LIFT_DISCLAIMER_PLACEHOLDER_JA : LIFT_DISCLAIMER_PLACEHOLDER_EN) +
      '">' +
      liftHint +
      "</span>"
    );
  }

  var LIFT_DISCLAIMER_PLACEHOLDER_JA =
    "正確な時間は公式HP・お問い合わせでご確認ください";
  var LIFT_DISCLAIMER_PLACEHOLDER_EN =
    "Confirm operating hours on the official site";

  var api = {
    DAY_BAND_START: DAY_BAND_START,
    windBandStoreIndex: windBandStoreIndex,
    bandAt: bandAt,
    bandForSegmentIndex: bandForSegmentIndex,
    sublineForSegmentIndex: sublineForSegmentIndex,
    sublineForListBar: sublineForListBar,
    captionMorningNote: captionMorningNote,
    formatSubline: formatSubline,
  };
  global.WindBandsDisplay = api;
  if (typeof module === "object" && module.exports) module.exports = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);