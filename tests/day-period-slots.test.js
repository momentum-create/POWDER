"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  buildForResortDay,
  buildDoc,
  windMaxMsFromBands,
  carriedTonightFromPrevious,
  applyOffset0Carryover,
  packDay,
} = require("../scripts/lib/day-period-slots.js");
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
      hourly_wind_speed_10m: snow.map(() => 7.2),
    };
    const doc = buildForResortDay(daily, 1, base, null);
    assert.ok(doc.night_total);
    assert.ok(doc.am);
    assert.ok(doc.pm);
    assert.equal(doc.am.wind_max_ms, 2);
  });

  it("fills wind from wind_bands when hourly wind missing", () => {
    const daily = {
      wind_bands: [
        [
          { wind_speed_10m_max: 2 },
          { wind_speed_10m_max: 6 },
          { wind_speed_10m_max: 9 },
          { wind_speed_10m_max: 11 },
          { wind_speed_10m_max: 5 },
        ],
        [],
      ],
      hourly_snowfall: new Array(24).fill(0),
      hourly_rain: new Array(24).fill(0),
      hourly_temp_2m: new Array(24).fill(-2),
      time: ["2026-12-25"],
    };
    assert.equal(windMaxMsFromBands(daily, 0, 8, 12), 2.5);
    const base = require("../scripts/lib/target-day.js").jstDayStartMs(
      Date.parse("2026-12-25T12:00:00+09:00"),
    );
    const doc = buildForResortDay(daily, 0, base, null);
    assert.equal(doc.am.wind_max_ms, 2.5);
  });

  it("carries last night from previous doc when base was yesterday", () => {
    const base = TargetDay.jstDayStartMs(Date.parse("2026-12-25T12:00:00+09:00"));
    const previousDoc = {
      meta: { base_jst: "2026-12-24" },
      resorts: {
        "1": {
          "1": { t: [3, 0, -4, 5.5], d: [1, 0, -3, 2], n: 4 },
        },
      },
    };
    const carried = carriedTonightFromPrevious(previousDoc, base, 1);
    assert.equal(carried.snow_cm, 3);
    assert.equal(carried.wind_max_ms, 5.5);
    const times = [];
    for (let h = 0; h < 24; h++) {
      times.push(new Date(base + h * 3600000).toISOString());
    }
    const daily = {
      time: ["2026-12-25", "2026-12-26"],
      hourly_time: times,
      hourly_snowfall: times.map((_, i) => (i < 8 ? 1 : 0)),
      hourly_rain: times.map(() => 0),
      hourly_temp_2m: times.map(() => -2),
      hourly_wind_speed_10m: times.map(() => 7.2),
    };
    const full = buildForResortDay(daily, 0, base, null);
    applyOffset0Carryover(full, carried);
    assert.equal(full.tonight.snow_cm, 3);
    assert.equal(full.night_total.snow_cm, 11);
    const packed = packDay(full);
    assert.ok(packed.t);
    assert.equal(packed.t[3], 5.5);
  });

  it("buildDoc applies carry for offset 0", () => {
    const base = TargetDay.jstDayStartMs(Date.parse("2026-12-25T08:00:00+09:00"));
    const weather = { _hourly_time: [] };
    const times = [];
    for (let h = 0; h < 24; h++) {
      times.push(new Date(base + h * 3600000).toISOString());
    }
    weather["1"] = {
      time: ["2026-12-25", "2026-12-26"],
      hourly_time: times,
      hourly_snowfall: times.map(() => 0),
      hourly_rain: times.map(() => 0),
      hourly_temp_2m: times.map(() => 0),
      hourly_wind_speed_10m: times.map(() => 3.6),
      wind_bands: [
        [
          { wind_speed_10m_max: 10 },
          { wind_speed_10m_max: 14 },
          { wind_speed_10m_max: 8 },
          { wind_speed_10m_max: 4 },
          { wind_speed_10m_max: 6 },
        ],
        [],
      ],
    };
    const previousDoc = {
      meta: { base_jst: "2026-12-24" },
      resorts: { "1": { "1": { t: [0, 0, -2, 18] } } },
    };
    const doc = buildDoc(weather, base, previousDoc);
    assert.equal(doc.resorts["1"]["0"].t[3], 18);
    assert.ok(doc.resorts["1"]["1"].t);
  });
});