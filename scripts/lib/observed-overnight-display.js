/**
 * Phase 3.4: do not treat today's closing-time observation as tomorrow's overnight snow line.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ObservedOvernightDisplay = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function finiteOrNull(v) {
    if (v == null || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  /** For decision card / TOP copy: offset 1+ → no observed overnight cm. */
  function overnightCmForCard(dayOffset, observedCm) {
    if (dayOffset >= 1) return null;
    return finiteOrNull(observedCm);
  }

  return {
    overnightCmForCard: overnightCmForCard,
  };
});