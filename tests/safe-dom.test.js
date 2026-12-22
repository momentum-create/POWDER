"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const SafeDom = require("../scripts/lib/safe-dom.js");

test("phase3.5: safeHttpUrl allows https only", () => {
  assert.equal(SafeDom.safeHttpUrl("https://example.com/x"), "https://example.com/x");
  assert.equal(SafeDom.safeHttpUrl("javascript:alert(1)"), null);
  assert.equal(SafeDom.safeHttpUrl(""), null);
});

test("phase3.5: escapeHtml encodes tags", () => {
  assert.equal(SafeDom.escapeHtml('<a "'), "&lt;a &quot;");
});