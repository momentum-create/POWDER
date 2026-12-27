/**
 * 昨日ビュー：24h 降雪と 15–24時降雪の並列表示（案A）。
 * ブラウザでは window.YesterdaySnowDisplay、Node では require。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.YesterdaySnowDisplay = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var STRINGS = {
    ja: {
      aria: "昨日の降雪（24時間と15時から24時）",
      h24: "24時間",
      h24short: "24h",
      eve: "15–24時",
      eveshort: "15–24",
      eveLong: "15時以降",
      sort: "並び",
      cm: "cm",
      waiting: "観測待ち",
      metaSub: "気象庁の毎時降雪（実測）",
      badge: "昨日の実測",
      nearby: "（付近）",
    },
    en: {
      aria: "Yesterday snowfall (24h and 15:00–24:00)",
      h24: "24 hours",
      h24short: "24h",
      eve: "15–24h",
      eveshort: "15–24",
      eveLong: "after 15:00",
      sort: "sort",
      cm: "cm",
      waiting: "Awaiting obs.",
      metaSub: "JMA hourly snowfall (observed)",
      badge: "Yesterday (obs.)",
      nearby: "(nearby)",
    },
  };

  function langPack(en) {
    return STRINGS[en ? "en" : "ja"];
  }

  function num(v) {
    return v != null && Number.isFinite(Number(v)) ? Number(v) : null;
  }

  /** @param {object|null} pd getPrevDayDisplayForResort の戻り */
  function values(pd) {
    if (!pd) return { h24: null, h1524: null };
    var h1524 = pd.totalClose != null ? num(pd.totalClose) : num(pd.total);
    var h24 = pd.total24h != null ? num(pd.total24h) : null;
    return { h24: h24, h1524: h1524 };
  }

  function fmtCm(v) {
    if (v == null) return "—";
    return v >= 10 ? v.toFixed(0) : v.toFixed(1);
  }

  function cellHtml(label, value, extraClass, sortTag) {
    var muted = value == null ? " yest-dual-score__cell--na" : "";
    var cls =
      "yest-dual-score__cell" +
      (extraClass ? " " + extraClass : "") +
      muted;
    var tag = sortTag
      ? '<div class="yest-dual-score__tag">' + sortTag + "</div>"
      : "";
    return (
      '<div class="' +
      cls +
      '">' +
      '<div class="yest-dual-score__k">' +
      label +
      "</div>" +
      '<div class="yest-dual-score__v">' +
      fmtCm(value) +
      '<span class="yest-dual-score__u">cm</span></div>' +
      tag +
      "</div>"
    );
  }

  /**
   * TOP10 右カラム（縦2セル）。
   * @param {object|null} pd
   * @param {boolean} en
   */
  function topCardScoreHtml(pd, en) {
    var L = langPack(en);
    var v = values(pd);
    if (v.h24 == null && v.h1524 == null) {
      return (
        '<div class="yest-dual-score yest-dual-score--waiting" role="group" aria-label="' +
        L.aria +
        '">' +
        cellHtml(L.h24, null, "", "") +
        cellHtml(L.eve, null, "yest-dual-score__cell--primary", L.waiting) +
        "</div>"
      );
    }
    return (
      '<div class="yest-dual-score" role="group" aria-label="' +
      L.aria +
      '">' +
      cellHtml(L.h24, v.h24, "", "") +
      cellHtml(L.eve, v.h1524, "yest-dual-score__cell--primary", L.sort) +
      "</div>"
    );
  }

  /**
   * 一覧カード右端（コンパクト横並び）。
   */
  function listScoreHtml(pd, en) {
    var L = langPack(en);
    var v = values(pd);
    if (v.h24 == null && v.h1524 == null) {
      return (
        '<div class="yest-dual-score yest-dual-score--compact yest-dual-score--waiting" role="group" aria-label="' +
        L.aria +
        '">' +
        cellHtml(L.h24short, null, "", "") +
        cellHtml(L.eveshort, null, "yest-dual-score__cell--primary", "") +
        "</div>"
      );
    }
    return (
      '<div class="yest-dual-score yest-dual-score--compact" role="group" aria-label="' +
      L.aria +
      '">' +
      cellHtml(L.h24short, v.h24, "", "") +
      cellHtml(L.eveshort, v.h1524, "yest-dual-score__cell--primary", "") +
      "</div>"
    );
  }

  /** メタ1行目：出典 */
  function metaPrimaryHtml(pd, en, nearNearby) {
    if (!pd || !pd.sourceLabel) return "—";
    var L = langPack(en);
  var near = nearNearby ? L.nearby : "";
    return "❄ " + pd.sourceLabel + near;
  }

  function metaSubHtml(en) {
    return langPack(en).metaSub;
  }

  function listBadgeText(en) {
    return langPack(en).badge;
  }

  function nearbyLabel(en) {
    return langPack(en).nearby;
  }

  return {
    values: values,
    fmtCm: fmtCm,
    topCardScoreHtml: topCardScoreHtml,
    listScoreHtml: listScoreHtml,
    metaPrimaryHtml: metaPrimaryHtml,
    metaSubHtml: metaSubHtml,
    listBadgeText: listBadgeText,
    nearbyLabel: nearbyLabel,
  };
});