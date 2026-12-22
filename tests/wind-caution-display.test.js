"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const W = require("../scripts/lib/wind-caution-display.js");

test("windCautionHeadline: calm AM, windy PM", () => {
  assert.match(W.windCautionHeadline(15, 40, true), /昼から/);
});

test("windSeverityClass matches UI thresholds", () => {
  assert.equal(W.windSeverityClass(8), "badge-wind-calm");
  assert.equal(W.windSeverityClass(25), "badge-wind-mod");
});