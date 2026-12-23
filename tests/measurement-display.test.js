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

test("phase4.5: formatSnowCm and detail legend", () => {
  assert.equal(M.formatSnowCm(12, true, false), "12cm");
  assert.equal(M.formatSnowCm(12, false, false), "12 cm");
  assert.equal(M.formatSnowCm(12, true, true), "12 cm");
  assert.match(M.formatTempRangeC(-5, 2, true), /°C/);
  assert.match(M.detailSheetUnitsLegend(true), /detail-units-legend/);
  assert.match(M.detailSheetUnitsLegend(false), /Units:/);
});