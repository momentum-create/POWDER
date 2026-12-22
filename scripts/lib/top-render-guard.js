/**
 * Phase 3.1: prevent nested renderTop10 while VPFD batch prefetch runs.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.TopRenderGuard = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var suspendDepth = 0;
  var rendering = false;
  var queued = false;

  function callRenderTop10() {
    var g = typeof globalThis !== "undefined" ? globalThis : root;
    if (g && typeof g.renderTop10 === "function") g.renderTop10();
  }

  function isSuspended() {
    return suspendDepth > 0;
  }

  function suspend() {
    suspendDepth++;
  }

  /** @param {boolean} requestRender call root.renderTop10 once when suspend cleared */
  function resume(requestRender) {
    if (suspendDepth > 0) suspendDepth--;
    if (requestRender && suspendDepth === 0) callRenderTop10();
  }

  function enterRender() {
    if (rendering) {
      queued = true;
      return false;
    }
    rendering = true;
    return true;
  }

  function leaveRender() {
    rendering = false;
    if (queued) {
      queued = false;
      callRenderTop10();
    }
  }

  function resetForTests() {
    suspendDepth = 0;
    rendering = false;
    queued = false;
  }

  return {
    isSuspended: isSuspended,
    suspend: suspend,
    resume: resume,
    enterRender: enterRender,
    leaveRender: leaveRender,
    resetForTests: resetForTests,
  };
});