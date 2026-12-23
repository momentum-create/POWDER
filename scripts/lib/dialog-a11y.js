/**
 * Phase 4.1: Escape, focus trap, and focus restore for role="dialog" surfaces.
 */
(function (root, factory) {
  var api = factory(root);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.DialogA11y = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function (root) {
  "use strict";

  var stack = [];
  var escapeBound = false;
  var FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

  function doc() {
    if (root && root.document) return root.document;
    if (typeof document !== "undefined") return document;
    return null;
  }

  function isVisible(node) {
    if (!node || node.hidden) return false;
    if (node.getAttribute && node.getAttribute("aria-hidden") === "true") return false;
    var d = doc();
    return node.offsetParent !== null || (d && node === d.activeElement);
  }

  function focusableIn(container) {
    if (!container || !container.querySelectorAll) return [];
    return Array.prototype.filter.call(container.querySelectorAll(FOCUSABLE), isVisible);
  }

  function resolveInitial(el, initialFocus) {
    if (!initialFocus) return null;
    if (typeof initialFocus !== "string") return initialFocus;
    var parts = initialFocus.split(",");
    for (var i = 0; i < parts.length; i++) {
      var sel = parts[i].trim();
      if (!sel) continue;
      var n = el.querySelector(sel);
      if (n) return n;
    }
    return null;
  }

  function isOpen(el) {
    if (!el) return false;
    if (el.getAttribute && el.getAttribute("aria-hidden") === "false") return true;
    if (el.classList) {
      if (el.classList.contains("map-layers-sheet--open")) return true;
      if (el.classList.contains("map-detail-sheet--open")) return true;
    }
    if (el.style && el.style.display === "flex") return true;
    return false;
  }

  function activeStackEntry() {
    for (var i = stack.length - 1; i >= 0; i--) {
      if (isOpen(stack[i].el)) return stack[i];
    }
    return null;
  }

  function onKeydown(e) {
    if (e.key === "Tab" && stack.length) trapTab(e);
    if (e.key !== "Escape") return;
    var entry = activeStackEntry();
    if (entry) {
      e.preventDefault();
      if (typeof entry.onEscape === "function") entry.onEscape();
    }
  }

  function trapTab(e) {
    var top = activeStackEntry();
    if (!top) return;
    var nodes = focusableIn(top.el);
    if (!nodes.length) return;
    var first = nodes[0];
    var last = nodes[nodes.length - 1];
    var d = doc();
    if (!d) return;
    var active = d.activeElement;
    if (!top.el.contains(active)) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
      return;
    }
    if (e.shiftKey) {
      if (active === first) {
        e.preventDefault();
        last.focus();
      }
    } else if (active === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function bindEscape() {
    var d = doc();
    if (!d || escapeBound) return;
    escapeBound = true;
    d.addEventListener("keydown", onKeydown);
  }

  function notifyOpen(el, opts) {
    if (!el) return;
    opts = opts || {};
    var d = doc();
    var prev = d && d.activeElement ? d.activeElement : null;
    stack = stack.filter(function (x) {
      return x.el !== el;
    });
    stack.push({ el: el, previousFocus: prev, onEscape: opts.onEscape });
    bindEscape();
    var target = resolveInitial(el, opts.initialFocus);
    if (!target) {
      var nodes = focusableIn(el);
      target = nodes[0] || null;
    }
    if (target && target.focus) {
      try {
        target.focus();
      } catch (_) {}
    }
  }

  function notifyClose(el) {
    if (!el) return;
    var restore = null;
    stack = stack.filter(function (x) {
      if (x.el === el) {
        restore = x.previousFocus;
        return false;
      }
      return true;
    });
    if (restore && typeof restore.focus === "function") {
      if (restore.isConnected === false) return;
      try {
        restore.focus();
      } catch (_) {}
    }
  }

  function resetForTests() {
    stack = [];
  }

  return {
    focusableIn: focusableIn,
    isOpen: isOpen,
    activeStackEntry: activeStackEntry,
    notifyOpen: notifyOpen,
    notifyClose: notifyClose,
    resetForTests: resetForTests,
  };
});