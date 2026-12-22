/**
 * Phase 3.5: safe http(s) links for decision card footer and TOP chips.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SafeDom = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  function safeHttpUrl(href) {
    if (!href || typeof href !== "string") return null;
    try {
      var base =
        root && root.location && root.location.origin
          ? root.location.origin + "/"
          : "https://japowsearch.com/";
      var u = new URL(href, base);
      if (u.protocol === "http:" || u.protocol === "https:") return u.href;
    } catch (_) {}
    return null;
  }

  function escapeHtml(text) {
    return String(text == null ? "" : text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function appendText(parent, text) {
    if (!parent) return;
    parent.appendChild((root.document || document).createTextNode(String(text == null ? "" : text)));
  }

  function appendSafeLink(parent, href, text, opts) {
    if (!parent) return null;
    var safe = safeHttpUrl(href);
    if (!safe) return null;
    var doc = root.document || document;
    var a = doc.createElement("a");
    a.href = safe;
    a.textContent = text == null ? safe : String(text);
    if (!opts || opts.newTab !== false) {
      a.target = "_blank";
      a.rel = "noopener";
    }
    parent.appendChild(a);
    return a;
  }

  /** Decision card foot: optional official resort link. */
  function appendOfficialSiteFoot(parent, resortUrl, isJa) {
    if (!parent) return;
    var doc = root.document || document;
    var wrap = doc.createElement("span");
    wrap.className = "top-card-decision__foot";
    var label = isJa ? "公式: " : "Official: ";
    appendText(wrap, label);
    var linked = appendSafeLink(wrap, resortUrl, isJa ? "サイト" : "site");
    if (!linked) appendText(wrap, "—");
    parent.appendChild(wrap);
  }

  return {
    safeHttpUrl: safeHttpUrl,
    escapeHtml: escapeHtml,
    appendText: appendText,
    appendSafeLink: appendSafeLink,
    appendOfficialSiteFoot: appendOfficialSiteFoot,
  };
});