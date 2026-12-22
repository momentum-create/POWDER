"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const DialogA11y = require("../scripts/lib/dialog-a11y.js");

test("phase4.1: isOpen respects aria-hidden and sheet class", () => {
  const el = {
    getAttribute: function (k) {
      return k === "aria-hidden" ? "false" : null;
    },
    classList: { contains: function () {
      return false;
    } },
    style: {},
  };
  assert.equal(DialogA11y.isOpen(el), true);
  el.getAttribute = function () {
    return "true";
  };
  assert.equal(DialogA11y.isOpen(el), false);
});

test("phase4.1: notifyOpen and notifyClose stack lifecycle", () => {
  DialogA11y.resetForTests();
  const dialog = {
    getAttribute: function () {
      return "false";
    },
    classList: { contains: function () {
      return false;
    } },
    style: { display: "flex" },
    querySelectorAll: function () {
      return [];
    },
    querySelector: function () {
      return null;
    },
    contains: function () {
      return true;
    },
  };
  assert.doesNotThrow(function () {
    DialogA11y.notifyOpen(dialog, { onEscape: function () {} });
    DialogA11y.notifyClose(dialog);
  });
});