/**
 * Phase 3.x: TOP decision card HTML (DecisionCardDisplay). Gated by DECISION_CARD_TOP_ENABLED in HTML.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TopDecisionCard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  function deps() {
    var D = null;
    var S = null;
    var DMW = null;
    var W = null;
    if (typeof module === "object" && module.exports) {
      try {
        D = require("./decision-card-display.js");
        S = require("./safe-dom.js");
        DMW = require("./decision-morning-wind.js");
        require("./wind-bands-display.js");
        W = root.WindBandsDisplay;
      } catch (_) {}
    } else {
      D = root.DecisionCardDisplay;
      S = root.SafeDom;
      DMW = root.DecisionMorningWind;
      W = root.WindBandsDisplay;
    }
    return { D: D, S: S, DMW: DMW, W: W };
  }

  function escapeHtml(text) {
    var d = deps();
    if (d.S && d.S.escapeHtml) return d.S.escapeHtml(text);
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeHttpUrl(href) {
    var d = deps();
    if (d.S && d.S.safeHttpUrl) return d.S.safeHttpUrl(href);
    return null;
  }

  function finiteOrNull(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  /** Rain mix level 0–2 from hourly mm arrays (popup parity). */
  function rainLevelFromHourly(dayIdx, snowArr, rainArr) {
    if (dayIdx == null || dayIdx < 0 || !Array.isArray(snowArr)) {
      return { rainLevel: 0, rainDataKnown: true };
    }
    var snowMmDay = 0;
    var rainMmDay = 0;
    var baseDay = dayIdx * 24;
    for (var i = baseDay; i < baseDay + 24 && i < snowArr.length; i++) {
      snowMmDay += snowArr[i] || 0;
      rainMmDay += (rainArr && rainArr[i]) || 0;
    }
    var rainLevel = 0;
    var totalMm = snowMmDay + rainMmDay;
    if (totalMm > 0) {
      var ratio = rainMmDay / totalMm;
      if (ratio > 0.7) rainLevel = 2;
      else if (ratio > 0.3) rainLevel = 1;
    }
    return { rainLevel: rainLevel, rainDataKnown: true };
  }

  function daytimeWindKmhForCard(p) {
    p = p || {};
    var d = deps();
    if (d.DMW) {
      var fromApi = d.DMW.daytimeWindKmh({
        dayOffset: p.dayOffset,
        daily: p.daily,
        vpfdDoc: p.vpfdDoc,
        baseTodayMs: p.baseTodayMs,
      });
      if (fromApi != null) return fromApi;
    }
    if (d.W && p.daily) {
      var dayMax = null;
      for (var b = 2; b <= 4; b++) {
        var band = d.W.bandAt(p.daily, p.dayOffset, b);
        var ws = band && band.wind_speed_10m_max;
        if (ws != null) dayMax = dayMax == null ? ws : Math.max(dayMax, ws);
      }
      return dayMax;
    }
    return null;
  }

  function rowClassForLine(line, isJa) {
    if (!line) return "";
    if (isJa) {
      if (line.indexOf("夜の新雪") === 0 || line.indexOf("日中") === 0) return "top-card-decision__row--snow";
      if (line.indexOf("朝の風") === 0 || line.indexOf("風に注意") === 0) return "top-card-decision__row--wind";
    } else {
      if (line.indexOf("Overnight") === 0 || line.indexOf("Daytime") === 0) return "top-card-decision__row--snow";
      if (line.indexOf("Morning wind") === 0 || line.indexOf("Wind:") === 0) return "top-card-decision__row--wind";
    }
    return "";
  }

  function buildFooterHtml(opts) {
    opts = opts || {};
    var isJa = !!opts.isJa;
    var chunks = [];
    var official = safeHttpUrl(opts.resortUrl);
    if (official) {
      chunks.push(
        '<a href="' +
          escapeHtml(official) +
          '" target="_blank" rel="noopener">' +
          escapeHtml(isJa ? "公式" : "Official") +
          "</a>",
      );
    }
    chunks.push(
      '<a href="https://www.jma.go.jp/bosai/warning/" target="_blank" rel="noopener">' +
        escapeHtml(isJa ? "警報" : "Warnings") +
        "</a>",
    );
    chunks.push(
      '<a href="https://www.jartic.or.jp/" target="_blank" rel="noopener">' +
        escapeHtml(isJa ? "道路" : "Roads") +
        "</a>",
    );
    if (opts.fetchedAt) {
      var ft = new Date(opts.fetchedAt);
      if (!isNaN(ft.getTime())) {
        var hh = String(ft.getHours()).padStart(2, "0");
        var mm = String(ft.getMinutes()).padStart(2, "0");
        chunks.push(escapeHtml(isJa ? "予報 " + hh + ":" + mm + "取得" : "Fcst " + hh + ":" + mm));
      }
    }
    if (opts.weatherStale) {
      chunks.push(escapeHtml(isJa ? "日付要確認" : "Check forecast date"));
    }
    return chunks.join(" · ");
  }

  function linesToHtml(model, isJa, footerHtml) {
    if (!model || !model.enabled || !model.lines || !model.lines.length) return "";
    var head = escapeHtml(isJa ? "参考（今日・明日）" : "Ref. (today / tomorrow)");
    var rows = model.lines
      .map(function (line) {
        var cls = rowClassForLine(line, isJa);
        return (
          '<div class="top-card-decision__row' +
          (cls ? " " + cls : "") +
          '">' +
          escapeHtml(line) +
          "</div>"
        );
      })
      .join("");
    var foot = footerHtml
      ? '<div class="top-card-decision__foot">' + footerHtml + "</div>"
      : "";
    return (
      '<div class="top-card-decision" data-decision-card="1">' +
      '<div class="top-card-decision__head">' +
      head +
      "</div>" +
      rows +
      foot +
      "</div>"
    );
  }

  /**
   * @param {object} input
   * @returns {string} HTML or ""
   */
  function buildHtml(input) {
    input = input || {};
    var d = deps();
    if (!d.D || !d.D.buildDecisionCardModel) return "";
    var model = d.D.buildDecisionCardModel({
      dayOffset: input.dayOffset,
      isJa: input.isJa,
      observedNightCm: input.observedNightCm,
      forecastDayCm: input.forecastDayCm,
      morningWindKmh: input.morningWindKmh,
      daytimeWindKmh: input.daytimeWindKmh,
      rainLevel: input.rainLevel,
      rainDataKnown: input.rainDataKnown,
      powderScore: input.powderScore,
      snowCalibration: input.snowCalibration,
    });
    if (!model.enabled) return "";
    var foot = buildFooterHtml({
      isJa: input.isJa,
      resortUrl: input.resortUrl,
      fetchedAt: input.fetchedAt,
      weatherStale: input.weatherStale,
    });
    return linesToHtml(model, !!input.isJa, foot);
  }

  return {
    rainLevelFromHourly: rainLevelFromHourly,
    daytimeWindKmhForCard: daytimeWindKmhForCard,
    buildFooterHtml: buildFooterHtml,
    linesToHtml: linesToHtml,
    buildHtml: buildHtml,
  };
});