"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const O = require("../scripts/lib/overnight-morning-snow.js");

const base = Date.UTC(2026, 11, 25) - 9 * 3600000;

test("ski day 1 window: today 15:00 → tomorrow 08:00 JST", () => {
  const w = O.windowMsForDayOffset(base, 1);
  assert.equal(w.end - w.start, 17 * 3600000);
  assert.equal(w.start, base + 15 * 3600000);
  assert.equal(w.end, base + 86400000 + 8 * 3600000);
});

test("ski day 0 window: yesterday 15:00 → today 08:00 JST", () => {
  const w = O.windowMsForDayOffset(base, 0);
  assert.equal(w.start, base - 86400000 + 15 * 3600000);
  assert.equal(w.end, base + 8 * 3600000);
});

test("compute uses cm not mm (10cm per hour sums to 17h)", () => {
  const times = [];
  const snow = [];
  for (let h = 0; h < 48; h++) {
    times.push(new Date(base - 86400000 + h * 3600000).toISOString());
    const inWin = h >= 15 && h < 32;
    snow.push(inWin ? 10 : 0);
  }
  const daily = { hourly_snowfall: snow, hourly_time: times, time: ["2026-12-24"] };
  const now = base + 6 * 3600000;
  const b = O.compute({
    daily,
    dayOffset: 0,
    baseTodayMs: base,
    nowMs: now,
  });
  assert.ok(b.totalCm != null);
  assert.equal(b.totalCm, 170);
});

test("tomorrow offset before window is all forecast", () => {
  const times = [];
  const snow = [];
  for (let h = 0; h < 48; h++) {
    times.push(new Date(base + h * 3600000).toISOString());
    snow.push(h >= 15 && h < 32 ? 2 : 0);
  }
  const daily = { hourly_snowfall: snow, hourly_time: times, time: ["2026-12-25"] };
  const now = base + 10 * 3600000;
  const b = O.compute({ daily, dayOffset: 1, baseTodayMs: base, nowMs: now });
  assert.equal(b.observedCm, null);
  assert.ok(b.forecastCm != null && b.forecastCm > 0);
});

test("infer hourly times from daily.time anchor", () => {
  const daily = { time: ["2026-12-25"], hourly_snowfall: [0, 1, 2] };
  const t = O.resolveHourlyTimes(daily, null);
  assert.equal(t.length, 3);
});