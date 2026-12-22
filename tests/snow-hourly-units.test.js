const { test } = require("node:test");
const assert = require("node:assert/strict");
const { hourlySnowToCm, segmentSnowCm } = require("../scripts/lib/snow-hourly-units.js");

test("hourly snowfall from Open-Meteo is already cm", () => {
  assert.equal(hourlySnowToCm(12.3), 12.3);
  assert.equal(hourlySnowToCm(0), 0);
});

test("segmentSnowCm reads snowCm or legacy snowMm field", () => {
  assert.equal(segmentSnowCm({ snowCm: 4.5 }), 4.5);
  assert.equal(segmentSnowCm({ snowMm: 8 }), 8);
  assert.equal(segmentSnowCm({ snowMm: 30, snowCm: 3 }), 3);
});