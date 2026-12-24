"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const O = require("../scripts/lib/overnight-morning-snow.js");

test("overnight window: 15:00 to next 08:00 JST", () => {
  const base = Date.UTC(2026, 11, 24) - 9 * 3600000;
  const w = O.windowMs(base);
  assert.equal(w.end - w.start, 17 * 3600000);
});

test("overnight compute sums hourly snow", () => {
  const times = [];
  const snow = [];
  const base = Date.UTC(2026, 11, 24) - 9 * 3600000;
  for (let h = 0; h < 48; h++) {
    times.push(new Date(base + h * 3600000).toISOString());
    snow.push(h >= 15 && h < 32 ? 10 : 0);
  }
  const daily = { hourly_snowfall: snow, hourly_time: times };
  const now = base + 20 * 3600000;
  const b = O.compute({ daily, nowMs: now, baseTodayMs: base });
  assert.ok(b.totalCm != null && b.totalCm > 0);
});