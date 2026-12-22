/**
 * Phase 3.6: morning 6–10h wind — JMA VPFD first, wind_bands fallback. Missing → null (not 0).
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DecisionMorningWind = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  function deps() {
    var J = null;
    var W = null;
    var T = null;
    if (typeof module === "object" && module.exports) {
      try {
        J = require("./jma-vpfd-wind.js");
        require("./wind-bands-display.js");
        W = root.WindBandsDisplay;
        T = require("./target-day.js");
      } catch (_) {}
    } else {
      J = root.JmaVpfdWind;
      W = root.WindBandsDisplay;
      T = root.TargetDay;
    }
    return { J: J, W: W, T: T };
  }

  function finiteOrNull(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  /**
   * @param {object} p
   * @param {number} p.dayOffset 0|1
   * @param {object} p.daily weather cache daily
   * @param {object} [p.vpfdDoc] cached VPFD JSON
   * @param {number} [p.baseTodayMs]
   */
  function morningWindKmh(p) {
    p = p || {};
    var dayOffset = p.dayOffset;
    if (dayOffset !== 0 && dayOffset !== 1) return null;
    var d = deps();
    var targetIso = null;
    if (d.T) {
      var base = p.baseTodayMs != null ? p.baseTodayMs : d.T.jstDayStartMs(Date.now());
      targetIso = d.T.offsetToIso(base, dayOffset);
    }
    if (p.vpfdDoc && d.J && targetIso) {
      var parsed = d.J.parseVpfd(p.vpfdDoc);
      var fromVpfd = d.J.bandMaxKmh(parsed, targetIso, 6, 10);
      if (fromVpfd != null) return fromVpfd;
    }
    if (d.W && p.daily) {
      var band = d.W.bandAt(p.daily, dayOffset, 1);
      if (band) return finiteOrNull(band.wind_speed_10m_max);
    }
    return null;
  }

  function daytimeWindKmh(p) {
    p = p || {};
    var dayOffset = p.dayOffset;
    if (dayOffset !== 0 && dayOffset !== 1) return null;
    var d = deps();
    var targetIso = null;
    if (d.T) {
      var base = p.baseTodayMs != null ? p.baseTodayMs : d.T.jstDayStartMs(Date.now());
      targetIso = d.T.offsetToIso(base, dayOffset);
    }
    if (p.vpfdDoc && d.J && targetIso) {
      var parsed = d.J.parseVpfd(p.vpfdDoc);
      var fromVpfd = d.J.bandMaxKmh(parsed, targetIso, 10, 17);
      if (fromVpfd != null) return fromVpfd;
    }
    if (d.W && p.daily) {
      var band = d.W.bandAt(p.daily, dayOffset, 2);
      if (band) return finiteOrNull(band.wind_speed_10m_max);
    }
    return null;
  }

  return {
    morningWindKmh: morningWindKmh,
    daytimeWindKmh: daytimeWindKmh,
  };
});