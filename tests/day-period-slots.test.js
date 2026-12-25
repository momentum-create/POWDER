"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { buildForResortDay } = require("../scripts/lib/day-period-slots.js");
const TargetDay = require("../scripts/lib/target-day.js");

describe("day-period-slots", () => {
  it("builds four segments for synthetic hourly", () => {
    const base = TargetDay.jstDayStartMs(Date.parse("2026-12-25T12:00:00+09:00"));
    const times = [];
    const start = base - 9 * 3600000;
    for (let h = 0; h < 48; h++) {
      times.push(new Date(start + h * 3600000).toISOString());
    }
    const snow = times.map((_, i) => (i >= 15 && i < 20 ? 1 : 0));
    const daily = {
      time: ["2026-12-24", "2026-12-25", "2026-12-26"],
      hourly_time: times,
      hourly_snowfall: snow,
      hourly_rain: snow.map(() => 0),
      hourly_temp_2m: snow.map(() => -3),
      hourly_wind_speed_10m: snow.map(() => 2),
    };
    const doc = buildForResortDay(daily, 1, base, null);
    assert.ok(doc.night_total);
    assert.ok(doc.am);
    assert.ok(doc.pm);
    assert.equal(doc.am.wind_max_ms, 2);
  });
});