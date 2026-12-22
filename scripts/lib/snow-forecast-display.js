/**
 * 予報降雪のレンジ・傾向表示（フェーズ2.4）。判断カードなしでも TOP・ツールチップで共有。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SnowForecastDisplay = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DEFAULT_CAL = {
    lead_0_1: { low_factor: 0.45, high_factor: 1.85 },
    lead_2: { light_cm: 3, moderate_cm: 12 },
    lead_3plus: { light_cm: 3, moderate_cm: 12 },
  };

  function mergeCal(user) {
    if (!user || typeof user !== "object") return DEFAULT_CAL;
    return {
      lead_0_1: Object.assign({}, DEFAULT_CAL.lead_0_1, user.lead_0_1 || {}),
      lead_2: Object.assign({}, DEFAULT_CAL.lead_2, user.lead_2 || {}),
      lead_3plus: Object.assign({}, DEFAULT_CAL.lead_3plus, user.lead_3plus || {}),
    };
  }

  /** @returns {{ lo: number, hi: number } | null} */
  function cmRangeForLead(dayOffset, cm, cal) {
    var c = mergeCal(cal);
    if (cm == null || !isFinite(cm) || dayOffset === -1) return null;
    if (dayOffset <= 1) {
      var f0 = c.lead_0_1;
      var lo = Math.max(0, Math.floor(cm * (f0.low_factor != null ? f0.low_factor : 0.45)));
      var hi = Math.max(lo, Math.ceil(cm * (f0.high_factor != null ? f0.high_factor : 1.85)));
      return { lo: lo, hi: hi };
    }
    return null;
  }

  /** lead: -1=実測cm, 0–1=レンジcm, 2=少/並/多, 3+=傾向 */
  function formatSnowByLead(dayOffset, cm, isJa, cal) {
    if (cm == null || !isFinite(cm)) return isJa ? "—" : "—";
    if (dayOffset === -1) return Math.round(cm * 10) / 10 + "cm";
    var c = mergeCal(cal);
    if (dayOffset <= 1) {
      var range = cmRangeForLead(dayOffset, cm, c);
      if (!range) return "—";
      if (range.lo === range.hi) return range.lo + "cm";
      return isJa ? range.lo + "–" + range.hi + "cm" : range.lo + "–" + range.hi + " cm";
    }
    var t = dayOffset === 2 ? c.lead_2 : c.lead_3plus;
    var light = t.light_cm != null ? t.light_cm : 3;
    var mod = t.moderate_cm != null ? t.moderate_cm : 12;
    if (dayOffset === 2) {
      if (cm < light) return isJa ? "少なめ" : "light";
      if (cm < mod) return isJa ? "並程度" : "moderate";
      return isJa ? "多め" : "heavy";
    }
    if (cm < light) return isJa ? "雪弱" : "low snow";
    if (cm < mod) return isJa ? "雪あり" : "some snow";
    return isJa ? "雪多め" : "snowy trend";
  }

  return {
    DEFAULT_CAL: DEFAULT_CAL,
    mergeCal: mergeCal,
    cmRangeForLead: cmRangeForLead,
    formatSnowByLead: formatSnowByLead,
  };
});