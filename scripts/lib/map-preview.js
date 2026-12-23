/**
 * Map pin preview labels (name, snow, source) for tooltips and a11y.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.MapPreview = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var EM = "\u2014";

  function hoverCapable() {
    if (!root || !root.matchMedia) return false;
    try {
      return root.matchMedia("(hover: hover) and (pointer: fine)").matches;
    } catch (_) {
      return false;
    }
  }

  function formatSnowCm(cm, isJa, isYesterday) {
    if (cm == null || Number.isNaN(cm)) {
      if (isYesterday) return isJa ? "\u6628\u65e5\u7684\u89b2\u6e2b\u964d\u96ea " + EM : "Yesterday observed " + EM;
      return isJa ? "\u964d\u96ea " + EM : "Snow " + EM;
    }
    var n = Math.round(cm);
    if (isYesterday) {
      return isJa ? "\u6628\u65e5\u7684\u89b2\u6e2b\u964d\u96ea " + n + "cm" : "Yesterday observed " + n + " cm";
    }
    return isJa ? "\u964d\u96ea " + n + "cm" : "Snow " + n + " cm";
  }

  function sourceSuffix(ctx) {
    if (!ctx || !ctx.sourceTitle) return "";
    var title = String(ctx.sourceTitle).trim();
    if (!title) return "";
    return ctx.isJa ? "\u30fb" + title : " \u00b7 " + title;
  }

  function closedSuffix(ctx) {
    if (!ctx || ctx.inSeason !== false) return "";
    return ctx.isJa ? "\uff08\u55b6\u696d\u671f\u9593\u5916\uff09" : " (off-season)";
  }

  function buildAriaLabel(ctx) {
    if (!ctx) return "";
    var parts = [String(ctx.name || "").trim(), String(ctx.pref || "").trim()];
    parts.push(formatSnowCm(ctx.snowCm, !!ctx.isJa, !!ctx.isYesterday));
    var src = sourceSuffix(ctx);
    if (src) parts.push(src.replace(/^\s*[\u30fb\u00b7]\s*/, ""));
    var closed = closedSuffix(ctx);
    if (closed) parts.push(closed);
    return parts.filter(Boolean).join("\u3001");
  }

  function buildTooltipLabel(ctx) {
    if (!ctx) return "";
    var line1 = String(ctx.name || "").trim();
    if (ctx.pref) line1 += ctx.isJa ? "\uff08" + ctx.pref + "\uff09" : " (" + ctx.pref + ")";
    var line2 = formatSnowCm(ctx.snowCm, !!ctx.isJa, !!ctx.isYesterday) + sourceSuffix(ctx);
    return line1 + closedSuffix(ctx) + "\n" + line2;
  }

  function uiStrings(isJa) {
    if (isJa) {
      return {
        detail: "\u8a73\u7d30\u3092\u898b\u308b",
        close: "\u9589\u3058\u308b",
        cardLabel: "\u30b2\u30ec\u30f3\u30c7\u30d7\u30ec\u30d3\u30e5\u30fc",
      };
    }
    return {
      detail: "View details",
      close: "Close",
      cardLabel: "Resort preview",
    };
  }

  return {
    EM: EM,
    hoverCapable: hoverCapable,
    formatSnowCm: formatSnowCm,
    buildAriaLabel: buildAriaLabel,
    buildTooltipLabel: buildTooltipLabel,
    uiStrings: uiStrings,
  };
});