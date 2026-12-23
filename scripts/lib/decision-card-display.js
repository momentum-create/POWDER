/**
 * Phase 3.0: decision card copy model (audit-backed). Not wired to TOP HTML until 3.x.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DecisionCardDisplay = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var SnowForecastDisplay = null;
  var MeasurementDisplay = null;
  var WindCautionDisplay = null;
  var ObservedOvernightDisplay = null;
  if (typeof module === "object" && module.exports) {
    try {
      SnowForecastDisplay = require("./snow-forecast-display.js");
      MeasurementDisplay = require("./measurement-display.js");
      WindCautionDisplay = require("./wind-caution-display.js");
      ObservedOvernightDisplay = require("./observed-overnight-display.js");
    } catch (_) {}
  } else {
    root = root || (typeof globalThis !== "undefined" ? globalThis : self);
    SnowForecastDisplay = root.SnowForecastDisplay;
    MeasurementDisplay = root.MeasurementDisplay;
    WindCautionDisplay = root.WindCautionDisplay;
    ObservedOvernightDisplay = root.ObservedOvernightDisplay;
  }

  function isEligibleDayOffset(dayOffset) {
    return dayOffset === 0 || dayOffset === 1;
  }

  function finiteOrNull(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function formatCm(cm, isJa) {
    var c = finiteOrNull(cm);
    if (c == null) return "—";
    var r = Math.round(c * 10) / 10;
    return isJa ? r + "cm" : r + " cm";
  }

  function formatWindKmh(kmh, isJa) {
    if (MeasurementDisplay && MeasurementDisplay.formatWindKmh) {
      return MeasurementDisplay.formatWindKmh(kmh, isJa);
    }
    var w = finiteOrNull(kmh);
    if (w == null) return "—";
    return isJa ? Math.round(w) + "km/h" : Math.round(w) + " km/h";
  }

  function rainLine(level, rainDataKnown, isJa) {
    if (MeasurementDisplay && MeasurementDisplay.rainRiskLabel) {
      var prefix = isJa ? "雨リスク " : "Rain ";
      return prefix + MeasurementDisplay.rainRiskLabel(level, rainDataKnown, isJa);
    }
    if (!rainDataKnown) return isJa ? "雨リスク —" : "Rain —";
    return isJa ? "雨リスク —" : "Rain —";
  }

  function powderVerdict(score, isJa) {
    var s = finiteOrNull(score);
    if (s == null) {
      return { level: "unknown", label: "—" };
    }
    if (s >= 75) {
      return { level: "go", label: isJa ? "条件良好（参考）" : "Favorable (ref.)" };
    }
    if (s >= 50) {
      return { level: "caution", label: isJa ? "参考上注意" : "Caution (ref.)" };
    }
    return { level: "nogo", label: isJa ? "参考上厳しめ" : "Unfavorable (ref.)" };
  }

  /**
   * @param {object} input
   * @returns {{ enabled: boolean, lines?: string[], verdict?: object }}
   */
  function buildDecisionCardModel(input) {
    input = input || {};
    var dayOffset = input.dayOffset;
    var isJa = !!input.isJa;
    if (!isEligibleDayOffset(dayOffset)) {
      return { enabled: false, reason: "day_offset" };
    }

    var lines = [];
    var nightCm = input.observedNightCm;
    if (ObservedOvernightDisplay && ObservedOvernightDisplay.overnightCmForCard) {
      nightCm = ObservedOvernightDisplay.overnightCmForCard(dayOffset, nightCm);
    } else if (dayOffset === 1) {
      nightCm = null;
    }
    if (dayOffset === 0) {
      lines.push(
        isJa
          ? "夜の新雪 " + (nightCm != null ? formatCm(nightCm, true) : "—")
          : "Overnight " + (nightCm != null ? formatCm(nightCm, false) : "—"),
      );
    }

    var dayCm = finiteOrNull(input.forecastDayCm);
    var daySnowText = "—";
    if (dayCm != null && SnowForecastDisplay && SnowForecastDisplay.formatSnowByLead) {
      daySnowText = SnowForecastDisplay.formatSnowByLead(
        dayOffset,
        dayCm,
        isJa,
        input.snowCalibration,
      );
    } else if (dayCm != null) {
      daySnowText = formatCm(dayCm, isJa);
    }
    lines.push(
      isJa ? "日中・予報 " + daySnowText : "Daytime " + daySnowText,
    );

    var morningKmh = finiteOrNull(input.morningWindKmh);
    lines.push(
      isJa
        ? "朝の風 " + formatWindKmh(morningKmh, true)
        : "Morning wind " + formatWindKmh(morningKmh, false),
    );

    lines.push(rainLine(input.rainLevel, !!input.rainDataKnown, isJa));

    if (
      WindCautionDisplay &&
      WindCautionDisplay.windCautionHeadline &&
      morningKmh != null &&
      input.daytimeWindKmh != null
    ) {
      var caution = WindCautionDisplay.windCautionHeadline(
        morningKmh,
        input.daytimeWindKmh,
        isJa,
      );
      if (caution) lines.push(caution);
    }

    var verdict = powderVerdict(input.powderScore, isJa);
    lines.push(isJa ? "判定 " + verdict.label : "Verdict " + verdict.label);

    return { enabled: true, lines: lines, verdict: verdict };
  }

  return {
    isEligibleDayOffset: isEligibleDayOffset,
    buildDecisionCardModel: buildDecisionCardModel,
    powderVerdict: powderVerdict,
  };
});