/**
 * Phase 3.8: up to 3 favorite resorts on TOP for quick compare (safe DOM).
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TopFavoritesCompare = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var LS_KEY = "powder.favorites";
  var MAX = 3;

  function doc() {
    return root.document || document;
  }

  function loadFavoriteIds() {
    try {
      var a = JSON.parse(root.localStorage.getItem(LS_KEY) || "[]");
      if (!Array.isArray(a)) return [];
      return a
        .map(function (x) {
          return parseInt(x, 10);
        })
        .filter(function (id) {
          return Number.isFinite(id);
        })
        .slice(0, MAX);
    } catch (_) {
      return [];
    }
  }

  function saveFavoriteIds(ids) {
    try {
      root.localStorage.setItem(LS_KEY, JSON.stringify(ids.slice(0, MAX)));
    } catch (_) {}
  }

  function toggleFavoriteResort(id, resortMap) {
    var n = parseInt(id, 10);
    if (!Number.isFinite(n) || !resortMap || !resortMap[n]) return loadFavoriteIds();
    var ids = loadFavoriteIds().filter(function (x) {
      return x !== n;
    });
    if (ids.indexOf(n) < 0) {
      ids.unshift(n);
      ids = ids.slice(0, MAX);
    }
    saveFavoriteIds(ids);
    return ids;
  }

  function isFavorite(id) {
    return loadFavoriteIds().indexOf(parseInt(id, 10)) >= 0;
  }

  /**
   * @param {HTMLElement} container
   * @param {{ resortMap: object, observedSnowCm: function, onOpenResort: function, isJa: boolean }} opts
   */
  function render(container, opts) {
    if (!container) return;
    var o = opts || {};
    var map = o.resortMap || {};
    var ids = loadFavoriteIds().filter(function (id) {
      return map[id];
    });
    container.textContent = "";
    if (ids.length < 2) {
      container.hidden = true;
      return;
    }
    container.hidden = false;
    var d = doc();
    var head = d.createElement("div");
    head.className = "top-card-decision__foot";
    head.style.margin = "0 0 4px";
    head.textContent = o.isJa ? "お気に入り比較（最大3）" : "Favorite compare (up to 3)";
    container.appendChild(head);
    ids.forEach(function (id) {
      var r = map[id];
      var btn = d.createElement("button");
      btn.type = "button";
      btn.className = "top-fav-chip";
      var label =
        typeof o.metricLabelForResort === "function"
          ? o.metricLabelForResort(id)
          : (function () {
              var obs = typeof o.observedSnowCm === "function" ? o.observedSnowCm(id) : null;
              return obs != null ? obs + "cm" : "—";
            })();
      btn.textContent = r.name + " · " + label;
      btn.addEventListener("click", function () {
        if (typeof o.onOpenResort === "function") o.onOpenResort(id);
      });
      container.appendChild(btn);
    });
  }

  return {
    LS_KEY: LS_KEY,
    MAX: MAX,
    loadFavoriteIds: loadFavoriteIds,
    saveFavoriteIds: saveFavoriteIds,
    toggleFavoriteResort: toggleFavoriteResort,
    isFavorite: isFavorite,
    render: render,
  };
});