"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const M = require("../scripts/lib/measurement-display.js");

test("windSortKey keeps null last and zero as calm", () => {
  assert.equal(M.windSortKey(null), 9999);
  assert.equal(M.windSortKey(0), 0);
  assert.equal(M.windSortKey(12), 12);
});

test("rainRiskLabel unknown vs known zero", () => {
  assert.equal(M.rainRiskLabel(0, false, true), "—");
  assert.equal(M.rainRiskLabel(0, true, true), "雪主体");
});

test("formatWindKmh null is em dash", () => {
  assert.equal(M.formatWindKmh(null, true), "—");
  assert.match(M.formatWindKmh(8, true), /8/);
});