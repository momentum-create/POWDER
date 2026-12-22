"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const DecisionMorningWind = require("../scripts/lib/decision-morning-wind.js");
const TargetDay = require("../scripts/lib/target-day.js");

test("phase3.6: missing morning wind is null not zero", () => {
  assert.equal(DecisionMorningWind.morningWindKmh({ dayOffset: 0, daily: {} }), null);
});

test("phase3.6: wind_bands band 6-10 fallback", () => {
  const daily = {
    snowfall_sum: [0, 0, 0, 0, 0, 0, 0, 0],
    wind_bands: [
      null,
      [null, { wind_speed_10m_max: 22 }, null, null, null],
    ],
  };
  assert.equal(DecisionMorningWind.morningWindKmh({ dayOffset: 0, daily: daily }), 22);
});