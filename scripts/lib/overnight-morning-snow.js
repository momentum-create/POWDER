/**
 * 今夜15時〜明朝8時（JST）の新雪（cm）。実測＋予報の合算と内訳。
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.OvernightMorningSnow = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var HOUR_MS = 3600000;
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

  /** Window: base日 15:00 JST → 翌日 08:00 JST（base = JST 0時）。 */
  function windowMs(baseTodayMs) {
    var d = deps().T;
    var base = baseTodayMs != null ? baseTodayMs : d ? d.jstDayStartMs(Date.now()) : null;
    if (base == null) return { start: null, end: null };
    return {
      start: base + CLOSING_H * HOUR_MS,
      end: base + (24 + MORNING_END_H) * HOUR_MS,
    };
  }

  function sumHourlySnowMm(daily, startMs, endMs, sharedHourlyTime) {
    if (!daily || startMs == null || endMs == null) return null;
    var snow = daily.hourly_snowfall;
    var times = daily.hourly_time || sharedHourlyTime;
    if (!Array.isArray(snow) || !Array.isArray(times) || !times.length) return null;
    var total = 0;
    var n = 0;
    for (var i = 0; i < times.length; i++) {
      var t = Date.parse(times[i]);
      if (!Number.isFinite(t)) continue;
      if (t >= startMs && t < endMs) {
        total += snow[i] || 0;
        n++;
      }
    }
    if (n === 0) return null;
    return total;
  }

  /**
   * @param {object} p
   * @param {object} p.daily
   * @param {number} [p.baseTodayMs]
   * @param {string[]} [p.sharedHourlyTime]
   * @param {number|null} [p.observedCmSinceClosing] observed snow cm from AMeDAS (15h window partial)
   */
  function compute(p) {
    p = p || {};
    var w = windowMs(p.baseTodayMs);
    if (w.start == null) return { totalCm: null, forecastCm: null, observedCm: null };
    var now = p.nowMs != null ? p.nowMs : Date.now();
    var forecastMm = sumHourlySnowMm(p.daily, Math.max(w.start, now), w.end, p.sharedHourlyTime);
    var pastMm = sumHourlySnowMm(p.daily, w.start, Math.min(now, w.end), p.sharedHourlyTime);
    var obs = finiteOrNull(p.observedCmSinceClosing);
    var forecastCm = forecastMm != null ? Math.round((forecastMm / 10) * 10) / 10 : null;
    var pastForecastCm = pastMm != null ? Math.round((pastMm / 10) * 10) / 10 : null;
    var observedPart = obs != null ? obs : pastForecastCm;
    var total =
      observedPart != null && forecastCm != null
        ? Math.round((observedPart + forecastCm) * 10) / 10
        : observedPart != null
          ? observedPart
          : forecastCm;
    return {
      totalCm: total,
      observedCm: observedPart,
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
    windowMs: windowMs,
    compute: compute,
    formatLine: formatLine,
  };
});