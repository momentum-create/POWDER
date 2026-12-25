"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const TargetDay = require("../scripts/lib/target-day.js");

test("phase3.3: getDayIndex matches daily.time", () => {
  const base = TargetDay.jstDayStartMs(Date.UTC(2026, 11, 21, 15, 0));
  const daily = {
    time: ["2026-12-21", "2026-12-22", "2026-12-23"],
    snowfall_sum: [1, 2, 3],
  };
  assert.equal(TargetDay.getDayIndex(daily, 0, base), 1);
  assert.equal(TargetDay.getDayIndex(daily, 1, base), 2);
});

test("phase3.3: stale iso before yesterday resets offset", () => {
  const base = TargetDay.jstDayStartMs(Date.UTC(2026, 11, 22, 15, 0));
  const r = TargetDay.reconcileStoredTargetOffset(base, "2026-12-20", -1);
  assert.equal(r.offset, 0);
  assert.equal(r.clearedIso, true);
});

test("phase3.3: iso round trip", () => {
  const base = TargetDay.jstDayStartMs(Date.UTC(2026, 11, 21, 15, 0));
  const iso = TargetDay.offsetToIso(base, 2);
  assert.equal(TargetDay.isoToOffset(base, iso), 2);
});

test("jstHour is independent of local timezone", () => {
  assert.equal(TargetDay.jstHour(Date.UTC(2026, 10, 30, 9, 30)), 18);
  assert.equal(TargetDay.jstHour(Date.UTC(2026, 10, 30, 19, 0)), 4);
});