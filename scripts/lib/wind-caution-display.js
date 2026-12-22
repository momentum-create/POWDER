/**
 * 風クラス・注意喚起（フェーズ2.5）。帯表示と将来の判断カードで共有。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.WindCautionDisplay = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var WIND_WORDS_JA = ["弱い", "やや弱い", "普通", "やや強い", "強い"];
  var WIND_WORDS_EN = ["light", "moderate-light", "moderate", "moderate-strong", "strong"];

  /** km/h → 5段階（15/25/35/50） */
  function windBucketIndex(kmh) {
    var v = Number(kmh);
    if (!isFinite(v)) return null;
    if (v < 15) return 0;
    if (v < 25) return 1;
    if (v < 35) return 2;
    if (v < 50) return 3;
    return 4;
  }

  function windWordFromKmh(kmh, isJa) {
    var i = windBucketIndex(kmh);
    if (i == null) return "—";
    return (isJa ? WIND_WORDS_JA : WIND_WORDS_EN)[i];
  }

  function kmhToMs(kmh) {
    var v = Number(kmh);
    if (!isFinite(v)) return null;
    return Math.round((v / 3.6) * 10) / 10;
  }

  /** 朝弱・昼強 / 終日強風 */
  function windCautionHeadline(morningKmh, daytimeKmh, isJa) {
    var m = Number(morningKmh);
    var d = Number(daytimeKmh);
    if (!isFinite(m) || !isFinite(d)) return "";
    if (m < 25 && d >= 35) return isJa ? "風に注意:昼から" : "Wind: stronger PM";
    if (d >= 50) return isJa ? "風に注意" : "High wind";
    if (m >= 50 || d >= 50) return isJa ? "風に注意" : "High wind";
    return "";
  }

  /** badge-wind-* 互換の km/h 閾値（10/20/35） */
  function windSeverityClass(kmh) {
    var v = Number(kmh);
    if (!isFinite(v)) return "badge-wind-calm";
    if (v < 10) return "badge-wind-calm";
    if (v < 20) return "badge-wind-light";
    if (v < 35) return "badge-wind-mod";
    return "badge-wind-strong";
  }

  return {
    windBucketIndex: windBucketIndex,
    windWordFromKmh: windWordFromKmh,
    kmhToMs: kmhToMs,
    windCautionHeadline: windCautionHeadline,
    windSeverityClass: windSeverityClass,
  };
});