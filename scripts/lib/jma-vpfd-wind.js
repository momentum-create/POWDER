/**
 * 気象庁地域時系列予報 VPFD の風（速さ区分・m/sレンジ）を朝6–9・昼10–16に要約。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.JmaVpfdWind = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /** speed 区分 → おおよその km/h（レンジ中央） */
  var SPEED_KMH = [
    null,
    4,
    9,
    14,
    19,
    24,
    29,
    34,
    39,
    44,
    50,
    55,
    60,
    70,
    80,
    90,
  ];

  function parseMsRange(rangeStr) {
    if (!rangeStr || typeof rangeStr !== "string") return null;
    var p = rangeStr.trim().split(/\s+/).map(Number);
    if (p.length >= 2 && isFinite(p[0]) && isFinite(p[1])) {
      return { lo: p[0], hi: p[1], midMs: (p[0] + p[1]) / 2 };
    }
    if (p.length === 1 && isFinite(p[0])) return { lo: p[0], hi: p[0], midMs: p[0] };
    return null;
  }

  function slotMidKmh(windEntry) {
    if (!windEntry) return null;
    var r = parseMsRange(windEntry.range);
    if (r) return Math.round(r.midMs * 3.6);
    var sp = Number(windEntry.speed);
    if (isFinite(sp) && SPEED_KMH[sp] != null) return SPEED_KMH[sp];
    return null;
  }

  function parseVpfd(doc) {
    if (!doc || !doc.areaTimeSeries) return null;
    var ats = doc.areaTimeSeries;
    if (!ats.timeDefines || !ats.wind) return null;
    var slots = [];
    for (var i = 0; i < ats.timeDefines.length; i++) {
      slots.push({
        time: ats.timeDefines[i],
        wind: ats.wind[i] || null,
      });
    }
    return {
      reportDateTime: doc.reportDateTime || null,
      slots: slots,
    };
  }

  function hourInJst(iso) {
    var m = /T(\d{2})/.exec(String(iso || ""));
    return m ? parseInt(m[1], 10) : null;
  }

  function dateInJst(iso) {
    return String(iso || "").slice(0, 10);
  }

  /** targetIso YYYY-MM-DD、band [fromH,toH) JST */
  function bandMaxKmh(parsed, targetIso, fromH, toH) {
    if (!parsed || !parsed.slots) return null;
    var best = null;
    for (var i = 0; i < parsed.slots.length; i++) {
      var s = parsed.slots[i];
      var td = s.time;
      var iso = td.dateTime || td;
      if (dateInJst(iso) !== targetIso) continue;
      var h = hourInJst(iso);
      if (h == null) continue;
      if (h < fromH || h >= toH) continue;
      var kmh = slotMidKmh(s.wind);
      if (kmh != null) best = best == null ? kmh : Math.max(best, kmh);
    }
    return best;
  }

  function morningDaytimeKmh(parsed, targetIso) {
    return {
      morning: bandMaxKmh(parsed, targetIso, 6, 10),
      daytime: bandMaxKmh(parsed, targetIso, 10, 17),
      areaLabel: null,
    };
  }

  return {
    parseMsRange: parseMsRange,
    slotMidKmh: slotMidKmh,
    parseVpfd: parseVpfd,
    morningDaytimeKmh: morningDaytimeKmh,
    bandMaxKmh: bandMaxKmh,
  };
});