"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const TargetDay = require("../scripts/lib/target-day.js");

test("defaultTargetDayOffset afternoon is tomorrow", () => {
  const noon = TargetDay.jstDayStartMs(Date.UTC(2026, 11, 22, 3, 0)) + 16 * 3600000;
  assert.equal(TargetDay.defaultTargetDayOffset(noon), 1);
  const morning = TargetDay.jstDayStartMs(Date.UTC(2026, 11, 22, 3, 0)) + 8 * 3600000;
  assert.equal(TargetDay.defaultTargetDayOffset(morning), 0);
});

test("getDayIndex matches daily.time", () => {
  const base = TargetDay.jstDayStartMs(Date.UTC(2026, 11, 21, 15, 0));
  const daily = {
    time: ["2026-12-21", "2026-12-22", "2026-12-23"],
    snowfall_sum: [1, 2, 3],
  };
  assert.equal(TargetDay.getDayIndex(daily, 0, base), 1);
  assert.equal(TargetDay.getDayIndex(daily, 1, base), 2);
});

test("iso round trip", () => {
  const base = TargetDay.jstDayStartMs(Date.UTC(2026, 11, 21, 15, 0));
  const iso = TargetDay.offsetToIso(base, 2);
  assert.equal(TargetDay.isoToOffset(base, iso), 2);
});