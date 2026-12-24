/**
 * Phase 3.x / A-persona: TOP decision card copy (operating, overnight snow, morning wx).
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.DecisionCardDisplay = factory(root);
})(typeof self !== "undefined" ? self : this, function (root) {
  "use strict";

  var MeasurementDisplay = null;
  if (typeof module === "object" && module.exports) {
    try {
      MeasurementDisplay = require("./measurement-display.js");
    } catch (_) {}
  } else {
    root = root || (typeof globalThis !== "undefined" ? globalThis : self);
    MeasurementDisplay = root.MeasurementDisplay;
  }

  function isEligibleDayOffset(dayOffset) {
    return dayOffset === 0 || dayOffset === 1;
  }

  function finiteOrNull(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  function formatWindMsFromKmh(kmh, isJa) {
    if (MeasurementDisplay && MeasurementDisplay.formatWindMsFromKmh) {
      return MeasurementDisplay.formatWindMsFromKmh(kmh, isJa);
    }
    var w = finiteOrNull(kmh);
    if (w == null) return "—";
    var ms = Math.round((w / 3.6) * 10) / 10;
    return isJa ? ms + "m/s" : ms + " m/s";
  }

  function rainText(level, rainDataKnown, isJa) {
    if (!rainDataKnown) return isJa ? "雨 —" : "Rain —";
    if (MeasurementDisplay && MeasurementDisplay.rainRiskLabel) {
      var lbl = MeasurementDisplay.rainRiskLabel(level, true, isJa);
      if (lbl === "—") return isJa ? "雨なし" : "No rain";
      if (level === 0) return isJa ? "雨なし" : "No rain";
      return isJa ? "雨 " + lbl : "Rain " + lbl;
    }
    return level > 0 ? (isJa ? "雨あり" : "Rain likely") : isJa ? "雨なし" : "No rain";
  }

  function morningWindNote(kmh, isJa) {
    var w = finiteOrNull(kmh);
    if (w == null) return "";
    var ms = w / 3.6;
    if (ms >= 10) {
      return isJa ? "（強め。運行は公式で確認）" : " (Strong — check official lifts)";
    }
    return "";
  }

  /**
   * @param {object} input
   * @returns {{ enabled: boolean, lines?: string[] }}
   */
  function buildDecisionCardModel(input) {
    input = input || {};
    var dayOffset = input.dayOffset;
    var isJa = !!input.isJa;
    if (!isEligibleDayOffset(dayOffset)) {
      return { enabled: false, reason: "day_offset" };
    }

    var lines = [];
    if (input.operatingLine) {
      lines.push(input.operatingLine);
    }
    if (input.overnightLine) {
      lines.push(input.overnightLine);
    }
    if (input.depthLine) {
      lines.push(input.depthLine);
    }

    var temp = input.morningTempC;
    var windMs = formatWindMsFromKmh(input.morningWindKmh, isJa);
    var windNote = morningWindNote(input.morningWindKmh, isJa);
    var rain = rainText(input.rainLevel, !!input.rainDataKnown, isJa);
  var tempStr =
      MeasurementDisplay && MeasurementDisplay.formatTempC
        ? MeasurementDisplay.formatTempC(temp, isJa)
        : temp != null
          ? Math.round(temp) + "°C"
          : "—";
    lines.push(
      isJa
        ? "明朝  風" + windMs + windNote + "  " + tempStr + "  " + rain
        : "Dawn  wind " + windMs + windNote + "  " + tempStr + "  " + rain,
    );

    if (input.forecastBiasNote) {
      lines.push(input.forecastBiasNote);
    }

    return { enabled: true, lines: lines };
  }

  return {
    isEligibleDayOffset: isEligibleDayOffset,
    buildDecisionCardModel: buildDecisionCardModel,
    formatWindMsFromKmh: formatWindMsFromKmh,
  };
});