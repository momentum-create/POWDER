/**
 * スキー日 d（targetDayOffset）向け: 前日15:00〜当日08:00 JST の新雪（cm）。Open-Meteo hourly は cm。
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OvernightMorningSnow = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var HOUR_MS = 3600000;
  var DAY_MS = 86400000;
  var MORNING_END_H = 8;
  var CLOSING_H = 15;

  function deps() {
    var T = null;
    if (typeof module === "object" && module.exports) {
      try {
        T = require("./target-day.js");
      } catch (_) {}
    } else {
      T = root.TargetDay;
    }
    return { T: T };
  }

  function finiteOrNull(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  /**
   * スキー日 offset d の夜: (today+d-1) 15:00 → (today+d) 08:00 JST。
   * baseTodayMs = 今日 0:00 JST。
   */
  function windowMsForDayOffset(baseTodayMs, dayOffset) {
    var d = finiteOrNull(dayOffset);
    if (d == null || baseTodayMs == null) return { start: null, end: null };
    return {
      start: baseTodayMs + (d - 1) * DAY_MS + CLOSING_H * HOUR_MS,
      end: baseTodayMs + d * DAY_MS + MORNING_END_H * HOUR_MS,
    };
  }

  function jstDayStartMs(nowMs) {
    var T = deps().T;
    return T ? T.jstDayStartMs(nowMs == null ? Date.now() : nowMs) : null;
  }

  /** @returns {string[]|null} */
  function resolveHourlyTimes(daily, sharedHourlyTime) {
    if (!daily) return sharedHourlyTime || null;
    if (Array.isArray(daily.hourly_time) && daily.hourly_time.length) return daily.hourly_time;
    if (sharedHourlyTime && sharedHourlyTime.length) return sharedHourlyTime;
    var snow = daily.hourly_snowfall;
    if (!Array.isArray(snow) || !snow.length) return null;
    var anchor = null;
    if (Array.isArray(daily.time) && daily.time[0]) {
      var p = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(daily.time[0]));
      if (p) anchor = Date.UTC(+p[1], +p[2] - 1, +p[3]) - 9 * HOUR_MS;
    }
    if (anchor == null) return null;
    var out = [];
    for (var i = 0; i < snow.length; i++) {
      out.push(new Date(anchor + i * HOUR_MS).toISOString());
    }
    return out;
  }

  function sumHourlySnowCm(daily, startMs, endMs, sharedHourlyTime) {
    if (!daily || startMs == null || endMs == null) return null;
    var snow = daily.hourly_snowfall;
    var times = resolveHourlyTimes(daily, sharedHourlyTime);
    if (!Array.isArray(snow) || !Array.isArray(times) || !times.length) return null;
    var total = 0;
    var n = 0;
    for (var i = 0; i < times.length; i++) {
      var t = Date.parse(times[i]);
      if (!Number.isFinite(t)) continue;
      if (t >= startMs && t < endMs) {
        var v = snow[i];
        if (v != null && isFinite(v)) {
          total += Number(v);
          n++;
        }
      }
    }
    if (n === 0) return null;
    return round1(total);
  }

  /**
   * @param {object} p
   * @param {number} [p.dayOffset] 0=今日のスキー日, 1=明日…
   * @param {number|null} [p.observedCmSinceClosing] AMeDAS（dayOffset===0 のみ渡す）
   */
  function compute(p) {
    p = p || {};
    var dayOff = p.dayOffset != null ? p.dayOffset : 0;
    if (dayOff < 0) return { totalCm: null, forecastCm: null, observedCm: null };
    var base = p.baseTodayMs != null ? p.baseTodayMs : jstDayStartMs(p.nowMs);
    var w = windowMsForDayOffset(base, dayOff);
    if (w.start == null) return { totalCm: null, forecastCm: null, observedCm: null };
    var now = p.nowMs != null ? p.nowMs : Date.now();
    var useObs = dayOff === 0 && p.observedCmSinceClosing != null;
    var obs = useObs ? finiteOrNull(p.observedCmSinceClosing) : null;

    if (now <= w.start) {
      var allFc = sumHourlySnowCm(p.daily, w.start, w.end, p.sharedHourlyTime);
      return { totalCm: allFc, observedCm: null, forecastCm: allFc };
    }

    if (now >= w.end) {
      if (obs != null) return { totalCm: obs, observedCm: obs, forecastCm: null };
      var allPast = sumHourlySnowCm(p.daily, w.start, w.end, p.sharedHourlyTime);
      return { totalCm: allPast, observedCm: allPast, forecastCm: null };
    }

    var pastCm = obs != null ? obs : sumHourlySnowCm(p.daily, w.start, now, p.sharedHourlyTime);
    var forecastCm = sumHourlySnowCm(p.daily, now, w.end, p.sharedHourlyTime);
    var total =
      pastCm != null && forecastCm != null
        ? round1(pastCm + forecastCm)
        : pastCm != null
          ? pastCm
          : forecastCm;
    return {
      totalCm: total,
      observedCm: pastCm,
      forecastCm: forecastCm,
    };
  }

  function formatLine(bundle, isJa) {
    if (!bundle || bundle.totalCm == null) return isJa ? "今夜〜明朝 —" : "Tonight–dawn —";
    var t = bundle.totalCm;
    var obs = bundle.observedCm;
    var fc = bundle.forecastCm;
    if (obs != null && fc != null && fc > 0) {
      return isJa
        ? "今夜〜明朝 " + t + "cm（実測" + obs + "+予報" + fc + "）"
        : "Tonight–dawn " + t + " cm (obs " + obs + " + fcst " + fc + ")";
    }
    return isJa ? "今夜〜明朝 " + t + "cm" : "Tonight–dawn " + t + " cm";
  }

  return {
    windowMsForDayOffset: windowMsForDayOffset,
    windowMs: function (baseTodayMs) {
      return windowMsForDayOffset(baseTodayMs, 0);
    },
    resolveHourlyTimes: resolveHourlyTimes,
    compute: compute,
    formatLine: formatLine,
  };
});