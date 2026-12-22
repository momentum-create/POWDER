/**
 * Phase 3.1: batch VPFD fetch; suspend TOP render until all requests settle.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.JmaVpfdPrefetch = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var cache = Object.create(null);
  var inflight = null;

  function guardApi() {
    if (root && root.TopRenderGuard) return root.TopRenderGuard;
    if (typeof module === "object" && module.exports) {
      try {
        return require("./top-render-guard.js");
      } catch (_) {}
    }
    return null;
  }

  function getCache() {
    return cache;
  }

  function fetchVpfd(class10, fetchFn) {
    if (!class10) return Promise.resolve(null);
    if (cache[class10]) return Promise.resolve(cache[class10]);
    var fetcher = fetchFn || (root && root.fetch ? root.fetch.bind(root) : null);
    if (!fetcher) return Promise.resolve(null);
    var url =
      "https://www.jma.go.jp/bosai/jmatile/data/wdist/VPFD/" + encodeURIComponent(class10) + ".json";
    return fetcher(url)
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .then(function (j) {
        if (j) cache[class10] = j;
        return j;
      })
      .catch(function () {
        return null;
      });
  }

  function collectClass10Codes(resorts, resolveClass10) {
    var codes = new Set();
    var list = resorts || [];
    var resolver = resolveClass10 || function () {
      return null;
    };
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      var c = resolver(r);
      if (c) codes.add(String(c));
    }
    return codes;
  }

  function prefetchJmaVpfdForResorts(resorts, resolveClass10, fetchFn) {
    var codes = collectClass10Codes(resorts, resolveClass10);
    if (!codes.size) return Promise.resolve();
    var Guard = guardApi();
    if (Guard && Guard.suspend) Guard.suspend();
    var jobs = [...codes].map(function (c) {
      return fetchVpfd(c, fetchFn);
    });
    return Promise.all(jobs)
      .catch(function () {
        return [];
      })
      .finally(function () {
        if (Guard && Guard.resume) Guard.resume(true);
      });
  }

  /** Schedule VPFD for visible TOP10 without calling renderTop10 from inside paint. */
  function afterTop10Paint(top10Resorts, resolveClass10) {
    if (inflight) return inflight;
    inflight = prefetchJmaVpfdForResorts(top10Resorts, resolveClass10).finally(function () {
      inflight = null;
    });
    return inflight;
  }

  function resetForTests() {
    cache = Object.create(null);
    inflight = null;
  }

  return {
    getCache: getCache,
    fetchVpfd: fetchVpfd,
    prefetchJmaVpfdForResorts: prefetchJmaVpfdForResorts,
    afterTop10Paint: afterTop10Paint,
    resetForTests: resetForTests,
  };
});