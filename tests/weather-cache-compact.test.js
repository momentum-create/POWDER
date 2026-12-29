const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
  compactResortDaily,
  compactWeatherCache,
  attachSharedHourlyTime,
  attachSharedDailyTime,
  countResortEntries,
  getModelSnowDepthM,
} = require("../scripts/lib/weather-cache-compact.js");

describe("weather-cache-compact", () => {
  it("stores only snow_depth_now_m and drops hourly_snow_depth array", () => {
    const depth = new Array(168).fill(0.42);
    depth[0] = 1.234567;
    const out = compactResortDaily({
      hourly_snowfall: [0.111, 0.222],
      hourly_snow_depth: depth,
    });
    assert.equal(out.snow_depth_now_m, 1.235);
    assert.equal(out.hourly_snow_depth, undefined);
    assert.deepEqual(out.hourly_snowfall, [0.11, 0.22]);
  });

  it("hoists identical hourly_time to _hourly_time", () => {
    const t = ["2026-01-01T00:00", "2026-01-01T01:00"];
    const doc = compactWeatherCache({
      1: { time: ["2026-01-01"], hourly_time: t, hourly_snowfall: [1, 2] },
      2: { time: ["2026-01-01"], hourly_time: t, hourly_snowfall: [3, 4] },
    });
    assert.equal(doc._v, 1);
    assert.deepEqual(doc._hourly_time, t);
    assert.equal(doc["1"].hourly_time, undefined);
    assert.equal(countResortEntries(doc), 2);
    const seeded = attachSharedHourlyTime(doc["1"], doc._hourly_time);
    assert.deepEqual(seeded.hourly_time, t);
  });

  it("hoists identical daily time to _daily_time", () => {
    const days = ["2026-01-01", "2026-01-02"];
    const hourly = ["2026-01-01T00:00", "2026-01-01T01:00"];
    const doc = compactWeatherCache({
      1: { time: days, hourly_time: hourly, hourly_snowfall: [1, 2] },
      2: { time: days, hourly_time: hourly, hourly_snowfall: [3, 4] },
    });
    assert.deepEqual(doc._daily_time, days);
    assert.equal(doc["1"].time, undefined);
    const seeded = attachSharedDailyTime(doc["1"], doc._daily_time);
    assert.deepEqual(seeded.time, days);
  });

  it("recompact keeps hoisted hourly and daily time", () => {
    const days = ["2026-01-01", "2026-01-02"];
    const hourly = ["2026-01-01T00:00", "2026-01-01T01:00"];
    const first = compactWeatherCache({
      1: { time: days, hourly_time: hourly, hourly_snowfall: [1, 2] },
      2: { time: days, hourly_time: hourly, hourly_snowfall: [3, 4] },
    });
    const again = compactWeatherCache(first);
    assert.equal(again._v, 1);
    assert.deepEqual(again._hourly_time, hourly);
    assert.deepEqual(again._daily_time, days);
    assert.equal(again["1"].hourly_time, undefined);
    assert.equal(again["2"].time, undefined);
  });

  it("getModelSnowDepthM reads compact or legacy", () => {
    assert.equal(getModelSnowDepthM({ snow_depth_now_m: 0.55 }), 0.55);
    assert.equal(getModelSnowDepthM({ hourly_snow_depth: [0.12, 0.9] }), 0.12);
    assert.equal(getModelSnowDepthM({}), null);
  });

  it("drops hourly 10m wind when wind_bands present", () => {
    const out = compactResortDaily({
      wind_bands: [[{ wind_speed_10m_max: 5 }]],
      hourly_wind_speed_10m: [1, 2, 3],
      hourly_wind_gusts_10m: [4, 5, 6],
    });
    assert.deepEqual(out.wind_bands, [[{ wind_speed_10m_max: 5 }]]);
    assert.equal(out.hourly_wind_speed_10m, undefined);
    assert.equal(out.hourly_wind_gusts_10m, undefined);
  });
});