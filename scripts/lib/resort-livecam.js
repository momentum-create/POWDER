/**
 * Official resort live camera URLs (data/resort-livecams.json).
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ResortLivecam = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var BLOCKED_HOSTS = [
    "steep.jp",
    "snolio.ski",
    "japansnowline.com",
    "japow-now.com",
    "tabide.com",
    "surfsnow.jp",
    "youtube.com",
    "youtu.be",
  ];

  function SafeDom() {
    if (typeof module === "object" && module.exports) {
      try {
        return require("./safe-dom.js");
      } catch (_) {
        return null;
      }
    }
    return root.SafeDom;
  }

  function escapeHtml(text) {
    var S = SafeDom();
    if (S && S.escapeHtml) return S.escapeHtml(text);
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function safeHttpUrl(href) {
    var S = SafeDom();
    if (S && S.safeHttpUrl) return S.safeHttpUrl(href);
    if (!href || typeof href !== "string") return null;
    try {
      var u = new URL(href);
      if (u.protocol === "https:" || u.protocol === "http:") return u.href;
    } catch (_) {}
    return null;
  }

  function hostBlocked(hostname) {
    if (!hostname) return true;
    var h = String(hostname).toLowerCase();
    for (var i = 0; i < BLOCKED_HOSTS.length; i++) {
      var b = BLOCKED_HOSTS[i];
      if (h === b || h.endsWith("." + b)) return true;
    }
    return false;
  }

  function mapFromDoc(doc) {
    if (!doc || typeof doc !== "object") return {};
    var resorts = doc.resorts;
    if (resorts && typeof resorts === "object") return resorts;
    return doc;
  }

  function entryFor(id, map) {
    if (!map) return null;
    var e = map[id] ?? map[String(id)];
    return e && typeof e === "object" ? e : null;
  }

  function urlFor(id, map) {
    var e = entryFor(id, map);
    if (!e || !e.url) return null;
    var safe = safeHttpUrl(e.url);
    if (!safe) return null;
    try {
      var host = new URL(safe).hostname;
      if (hostBlocked(host) && !e.allow_youtube) return null;
    } catch (_) {
      return null;
    }
    return safe;
  }

  function linkHtml(id, map, isJa) {
    var href = urlFor(id, map);
    if (!href) return "";
    var e = entryFor(id, map);
    var provider = e && e.provider;
    var isWni = provider === "weathernews";
    var isSkiday = provider === "skiday";
    var label = isJa ? "ライブカメラ ↗" : "Live camera ↗";
    var aria = isJa
      ? isWni
        ? "ウェザーニュースのゲレンデカメラ（新しいタブで開く）"
        : isSkiday
          ? "SKIDAYのゲレンデライブカメラ（新しいタブで開く）"
          : "公式ライブカメラ（新しいタブで開く）"
      : isWni
        ? "Weathernews slope camera (opens in new tab)"
        : isSkiday
          ? "SKIDAY slope live camera (opens in new tab)"
          : "Official live camera (opens in new tab)";
    return (
      '<a class="resort-livecam-link" href="' +
      escapeHtml(href) +
      '" target="_blank" rel="noopener noreferrer" aria-label="' +
      escapeHtml(aria) +
      '">' +
      escapeHtml(label) +
      "</a>"
    );
  }

  function rowHtml(id, map, isJa, rowClass) {
    var inner = linkHtml(id, map, isJa);
    if (!inner) return "";
    var cls = rowClass || "popup-livecam-row";
    return '<div class="' + cls + '">' + inner + "</div>";
  }

  return {
    BLOCKED_HOSTS: BLOCKED_HOSTS,
    mapFromDoc: mapFromDoc,
    entryFor: entryFor,
    urlFor: urlFor,
    linkHtml: linkHtml,
    rowHtml: rowHtml,
    hostBlocked: hostBlocked,
    safeHttpUrl: safeHttpUrl,
  };
});