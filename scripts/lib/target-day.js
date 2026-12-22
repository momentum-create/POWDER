/**
 * カレンダー日付と dayOffset の相互変換・天気 JSON の日付インデックス。
 * Node では module.exports、ブラウザでは TargetDay。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TargetDay = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var JST_MS = 9 * 3600000;

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  /** JST の暦日 00:00 の epoch ms */
  function jstDayStartMs(epochMs) {
    var p = new Date(epochMs + JST_MS);
    return Date.UTC(p.getUTCFullYear(), p.getUTCMonth(), p.getUTCDate()) - JST_MS;
  }

  function formatIsoFromMs(epochMs) {
    var p = new Date(epochMs + JST_MS);
    return p.getUTCFullYear() + "-" + pad2(p.getUTCMonth() + 1) + "-" + pad2(p.getUTCDate());
  }

  function parseIsoDay(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    return jstDayStartMs(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  }

  /** 0–14時→今日(0)、15時以降→明日(1)。初回訪問用 */
  function defaultTargetDayOffset(nowMs) {
    var h = new Date((nowMs == null ? Date.now() : nowMs) + JST_MS).getUTCHours();
    return h >= 15 ? 1 : 0;
  }

  function offsetToIso(baseTodayMs, dayOffset) {
    if (dayOffset === -1) return formatIsoFromMs(baseTodayMs - 86400000);
    return formatIsoFromMs(baseTodayMs + dayOffset * 86400000);
  }

  function isoToOffset(baseTodayMs, iso) {
    var t = parseIsoDay(iso);
    if (t == null) return null;
    return Math.round((t - baseTodayMs) / 86400000);
  }

  /**
   * daily.time (YYYY-MM-DD) と目標 offset から snowfall_sum のインデックス。
   * フォールバック: 8日配列なら +1、それ以外は offset のまま。
   */
  function getDayIndex(daily, dayOffset, baseTodayMs, nowMs) {
    if (dayOffset === -1) return null;
    if (!daily || !daily.snowfall_sum) return dayOffset;
    var base = baseTodayMs != null ? baseTodayMs : jstDayStartMs(nowMs == null ? Date.now() : nowMs);
    var targetIso = offsetToIso(base, dayOffset);
    if (Array.isArray(daily.time)) {
      var idx = daily.time.indexOf(targetIso);
      if (idx >= 0) return idx;
    }
    return dayOffset + (daily.snowfall_sum.length > 7 ? 1 : 0);
  }

  function dataAnchorIso(daily) {
    if (daily && Array.isArray(daily.time) && daily.time.length) {
      var t0 = daily.time[0];
      if (daily.snowfall_sum && daily.snowfall_sum.length > 7) {
        return t0;
      }
    }
    return null;
  }

  /** キャッシュの先頭日が JST 今日より古い */
  function isWeatherStaleForToday(daily, baseTodayMs, nowMs) {
    var anchor = dataAnchorIso(daily);
    if (!anchor) return false;
    var todayIso = formatIsoFromMs(baseTodayMs != null ? baseTodayMs : jstDayStartMs(nowMs == null ? Date.now() : nowMs));
    return anchor < todayIso;
  }

  return {
    JST_MS: JST_MS,
    jstDayStartMs: jstDayStartMs,
    formatIsoFromMs: formatIsoFromMs,
    parseIsoDay: parseIsoDay,
    defaultTargetDayOffset: defaultTargetDayOffset,
    offsetToIso: offsetToIso,
    isoToOffset: isoToOffset,
    getDayIndex: getDayIndex,
    dataAnchorIso: dataAnchorIso,
    isWeatherStaleForToday: isWeatherStaleForToday,
  };
});