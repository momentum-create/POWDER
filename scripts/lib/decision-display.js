/**
 * 今日・明日の行き先判断用: カード文言・雪の粗さ表示・簡易判定。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DecisionDisplay = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var WIND_WORDS_JA = ["弱い", "やや弱い", "普通", "やや強い", "強い"];
  var WIND_WORDS_EN = ["light", "moderate-light", "moderate", "moderate-strong", "strong"];

  function windWordFromKmh(kmh, isJa) {
    var v = Number(kmh);
    if (!isFinite(v)) return isJa ? "—" : "—";
    var i;
    if (v < 15) i = 0;
    else if (v < 25) i = 1;
    else if (v < 35) i = 2;
    else if (v < 50) i = 3;
    else i = 4;
    return (isJa ? WIND_WORDS_JA : WIND_WORDS_EN)[i];
  }

  function kmhToMs(kmh) {
    var v = Number(kmh);
    if (!isFinite(v)) return null;
    return Math.round((v / 3.6) * 10) / 10;
  }

  /** lead: -1=昨日実測, 0–1 cm, 2 少/並/多, 3+ 傾向 */
  function formatSnowByLead(dayOffset, cm, isJa) {
    if (cm == null || !isFinite(cm)) return isJa ? "—" : "—";
    if (dayOffset === -1) return Math.round(cm * 10) / 10 + "cm";
    if (dayOffset <= 1) {
      var lo = Math.max(0, Math.floor(cm * 0.6));
      var hi = Math.max(lo, Math.ceil(cm * 1.4));
      if (lo === hi) return lo + "cm";
      return isJa ? lo + "–" + hi + "cm" : lo + "–" + hi + " cm";
    }
    if (dayOffset === 2) {
      if (cm < 3) return isJa ? "少なめ" : "light";
      if (cm < 12) return isJa ? "並程度" : "moderate";
      return isJa ? "多め" : "heavy";
    }
    if (cm < 3) return isJa ? "雪弱" : "low snow";
    if (cm < 12) return isJa ? "雪あり" : "some snow";
    return isJa ? "雪多め" : "snowy trend";
  }

  function formatWindBandLine(morningKmh, daytimeKmh, isJa) {
    var m = windWordFromKmh(morningKmh, isJa);
    var d = windWordFromKmh(daytimeKmh, isJa);
    var mMs = kmhToMs(morningKmh);
    var dMs = kmhToMs(daytimeKmh);
    if (isJa) {
      return (
        "風 朝 " +
        m +
        (mMs != null ? "(" + mMs + "m/s)" : "") +
        " → 昼 " +
        d +
        (dMs != null ? "(" + dMs + "m/s)" : "")
      );
    }
    return (
      "Wind AM " +
      m +
      (mMs != null ? " (" + mMs + " m/s)" : "") +
      " → PM " +
      d +
      (dMs != null ? " (" + dMs + " m/s)" : "")
    );
  }

  function windCautionHeadline(morningKmh, daytimeKmh, isJa) {
    var m = Number(morningKmh);
    var d = Number(daytimeKmh);
    if (!isFinite(m) || !isFinite(d)) return "";
    if (m < 25 && d >= 35) return isJa ? "風に注意:昼から" : "Wind: stronger PM";
    if (d >= 50) return isJa ? "風に注意" : "High wind";
    return "";
  }

  function glanceVerdictFromInputs(opts) {
    var o = opts || {};
    var isJa = o.isJa !== false;
    var score = o.score;
    var rainRisk = o.rainRisk;
    var windDayKmh = o.windDayKmh;
    if (rainRisk === "dominant") {
      return isJa ? "雨混じり注意" : "Rain risk";
    }
    if (rainRisk === "wet") {
      return isJa ? "湿った雪の可能性" : "Wet snow possible";
    }
    if (windDayKmh != null && windDayKmh >= 50) {
      return isJa ? "風が強い" : "Strong wind";
    }
    if (score != null && score < 35) {
      return isJa ? "参考上厳しめ" : "Tough conditions";
    }
    if (score != null && score < 55) {
      return isJa ? "条件は並程度" : "Fair conditions";
    }
    if (o.overnightCm != null && o.overnightCm >= 15) {
      return isJa ? "新雪あり" : "Fresh snow";
    }
    return isJa ? "行きやすめ" : "Good to go";
  }

  function escapeHtml(s) {
    return String(s || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /**
   * トップカード用 HTML（L0–L1）
   * opts: { headline, overnightLine, daytimeLine, windLine, tempRainLine, footerLine, isJa }
   */
  function topCardDecisionHtml(opts) {
    var o = opts || {};
    var parts = [];
    if (o.headline) {
      parts.push(
        '<div class="top-card-decision__head">' + escapeHtml(o.headline) + "</div>",
      );
    }
    if (o.overnightLine) {
      parts.push(
        '<div class="top-card-decision__row top-card-decision__row--snow">' +
          escapeHtml(o.overnightLine) +
          "</div>",
      );
    }
    if (o.daytimeLine) {
      parts.push(
        '<div class="top-card-decision__row">' + escapeHtml(o.daytimeLine) + "</div>",
      );
    }
    if (o.windLine) {
      parts.push(
        '<div class="top-card-decision__row top-card-decision__row--wind">' +
          escapeHtml(o.windLine) +
          "</div>",
      );
    }
    if (o.tempRainLine) {
      parts.push(
        '<div class="top-card-decision__row top-card-decision__row--temp">' +
          escapeHtml(o.tempRainLine) +
          "</div>",
      );
    }
    if (o.footerLine) {
      parts.push(
        '<div class="top-card-decision__foot">' + escapeHtml(o.footerLine) + "</div>",
      );
    }
    if (!parts.length) return "";
    return '<div class="top-card-decision">' + parts.join("") + "</div>";
  }

  return {
    windWordFromKmh: windWordFromKmh,
    kmhToMs: kmhToMs,
    formatSnowByLead: formatSnowByLead,
    formatWindBandLine: formatWindBandLine,
    windCautionHeadline: windCautionHeadline,
    glanceVerdictFromInputs: glanceVerdictFromInputs,
    topCardDecisionHtml: topCardDecisionHtml,
    escapeHtml: escapeHtml,
  };
});