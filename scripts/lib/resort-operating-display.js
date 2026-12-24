/**
 * 営業期間バッジ・ランキング対象判定（ブラウザ + Node）。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ResortOperatingDisplay = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function parseMmDd(s) {
    if (!s) return null;
    var m = String(s).trim().match(/^(\d{1,2})[-/](\d{1,2})$/);
    if (!m) return null;
    var month = parseInt(m[1], 10);
    var day = parseInt(m[2], 10);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return month * 100 + day;
  }

  function inSeasonForPeriod(open, close, date) {
    var openVal = parseMmDd(open);
    var closeVal = parseMmDd(close);
    if (openVal == null || closeVal == null) return true;
    var d = date || new Date();
    var cur = (d.getMonth() + 1) * 100 + d.getDate();
    if (openVal > closeVal) return cur >= openVal || cur <= closeVal;
    return cur >= openVal && cur <= closeVal;
  }

  /**
   * @param {object} r resort
   * @param {object} operatingCache id -> { open, close, verified, ... }
   */
  function recordForResort(r, operatingCache) {
    if (!r) return null;
    var fromEmbed =
      r.openDate != null && r.closeDate != null
        ? {
            open: String(r.openDate).replace("/", "-"),
            close: String(r.closeDate).replace("/", "-"),
            verified: true,
            source: "RESORTS",
          }
        : null;
    var fromCache =
      operatingCache && operatingCache[r.id] != null ? operatingCache[r.id] : null;
    return fromCache || fromEmbed;
  }

  function isVerifiedOffSeason(r, operatingCache, date) {
    var rec = recordForResort(r, operatingCache);
    if (!rec || rec.verified === false) return false;
    return !inSeasonForPeriod(rec.open, rec.close, date);
  }

  /** TOP ランキング母集団 */
  function isRankingOperatingEligible(r, operatingCache, date) {
    return !isVerifiedOffSeason(r, operatingCache, date);
  }

  /**
   * @returns {{ key: string, labelJa: string, labelEn: string }}
   */
  function operatingStatus(r, operatingCache, date) {
    var rec = recordForResort(r, operatingCache);
    if (!rec) {
      return {
        key: "unknown",
        labelJa: "営業情報 未確認",
        labelEn: "Hours unverified",
      };
    }
    if (rec.verified === false) {
      return {
        key: "provisional",
        labelJa: "営業期間（要公式確認）",
        labelEn: "Season provisional",
      };
    }
    var inSeason = inSeasonForPeriod(rec.open, rec.close, date);
    if (!inSeason) {
      return {
        key: "closed",
        labelJa: "営業期間外",
        labelEn: "Off-season",
      };
    }
    return {
      key: "open",
      labelJa: "営業期間内（登録データ）",
      labelEn: "In season (registered)",
    };
  }

  return {
    parseMmDd: parseMmDd,
    inSeasonForPeriod: inSeasonForPeriod,
    recordForResort: recordForResort,
    isVerifiedOffSeason: isVerifiedOffSeason,
    isRankingOperatingEligible: isRankingOperatingEligible,
    operatingStatus: operatingStatus,
  };
});