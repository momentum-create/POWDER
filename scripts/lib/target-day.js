/**
 * カレンダー日付と dayOffset の相互変換・天気 JSON の日付インデックス。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TargetDay = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var JST_MS = 9 * 3600000;

  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function jstDayStartMs(epochMs) {
    var p = new Date(epochMs + JST_MS);
    return Date.UTC(p.getUTCFullYear(), p.getUTCMonth(), p.getUTCDate()) - JST_MS;
  }

  function formatIsoFromMs(epochMs) {
    var p = new Date(epochMs + JST_MS);
    return p.getUTCFullYear() + "-" + pad2(p.getUTCMonth() + 1) + "-" + pad2(p.getUTCDate());
  }

  /** 0–23 JST; independent of runner local timezone. */
  function jstHour(epochMs) {
    return new Date((epochMs == null ? Date.now() : epochMs) + JST_MS).getUTCHours();
  }

  function parseIsoDay(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ""));
    if (!m) return null;
    return jstDayStartMs(Date.UTC(+m[1], +m[2] - 1, +m[3]));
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
   * Restore offset from ISO; drop iso when it maps before 昨日 (stale tab).
   * @returns {{ offset: number, clearedIso: boolean }}
   */
  function reconcileStoredTargetOffset(baseTodayMs, iso, legacyOffset) {
    if (iso) {
      var off = isoToOffset(baseTodayMs, iso);
      if (off != null) {
        if (off < -1) return { offset: 0, clearedIso: true };
        if (off > 6) return { offset: 6, clearedIso: false };
        return { offset: off, clearedIso: false };
      }
    }
    if (legacyOffset != null && legacyOffset >= -1 && legacyOffset <= 6) {
      return { offset: legacyOffset, clearedIso: false };
    }
    return { offset: 0, clearedIso: true };
  }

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

  function isWeatherStaleForToday(daily, baseTodayMs, nowMs) {
    var anchor = dataAnchorIso(daily);
    if (!anchor) return false;
    var todayIso = formatIsoFromMs(baseTodayMs != null ? baseTodayMs : jstDayStartMs(nowMs == null ? Date.now() : nowMs));
    return anchor < todayIso;
  }

  return {
    JST_MS: JST_MS,
    jstDayStartMs: jstDayStartMs,
    jstHour: jstHour,
    formatIsoFromMs: formatIsoFromMs,
    parseIsoDay: parseIsoDay,
    offsetToIso: offsetToIso,
    isoToOffset: isoToOffset,
    reconcileStoredTargetOffset: reconcileStoredTargetOffset,
    getDayIndex: getDayIndex,
    dataAnchorIso: dataAnchorIso,
    isWeatherStaleForToday: isWeatherStaleForToday,
  };
});