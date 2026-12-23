/**
 * Phase 4.4: Family persona — filter by beginner-run share in resort master (runs.beginner %).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.FamilyPersona = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  /** Minimum beginner-run % to count as family-friendly (RESORTS runs.* are shares, not counts). */
  var BEGINNER_MIN_PCT = 30;

  function finiteOrNull(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return Number.isFinite(n) ? n : null;
  }

  function beginnerPercent(resort) {
    if (!resort || !resort.runs) return null;
    return finiteOrNull(resort.runs.beginner);
  }

  function hasBeginnerData(resort) {
    return beginnerPercent(resort) != null;
  }

  function isFamilyFriendly(resort) {
    var p = beginnerPercent(resort);
    return p != null && p >= BEGINNER_MIN_PCT;
  }

  function beginnerBadgeText(resort, isJa) {
    var p = beginnerPercent(resort);
    if (p == null) return "";
    var n = Math.round(p);
    return isJa ? "初級" + n + "%" : "Beginner " + n + "%";
  }

  function runsSummaryLine(resort, isJa) {
    if (!resort || !resort.runs) return "";
    var b = beginnerPercent(resort);
    var i = finiteOrNull(resort.runs.intermediate);
    var a = finiteOrNull(resort.runs.advanced);
    if (b == null && i == null && a == null) return "";
    if (isJa) {
      return (
        "初級" +
        (b != null ? Math.round(b) + "%" : "—") +
        " · 中級" +
        (i != null ? Math.round(i) + "%" : "—") +
        " · 上級" +
        (a != null ? Math.round(a) + "%" : "—")
      );
    }
    return (
      "Beg " +
      (b != null ? Math.round(b) + "%" : "—") +
      " · Int " +
      (i != null ? Math.round(i) + "%" : "—") +
      " · Adv " +
      (a != null ? Math.round(a) + "%" : "—")
    );
  }

  return {
    BEGINNER_MIN_PCT: BEGINNER_MIN_PCT,
    beginnerPercent: beginnerPercent,
    hasBeginnerData: hasBeginnerData,
    isFamilyFriendly: isFamilyFriendly,
    beginnerBadgeText: beginnerBadgeText,
    runsSummaryLine: runsSummaryLine,
  };
});