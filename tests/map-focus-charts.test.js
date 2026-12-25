"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const MapFocusCharts = require("../scripts/lib/map-focus-charts.js");

describe("map-focus-charts", () => {
  it("converts band wind km/h to m/s for segment", () => {
    const daily = {
      wind_bands: [
        [
          { wind_speed_10m_max: 2 },
          { wind_speed_10m_max: 36 },
          { wind_speed_10m_max: 9 },
          { wind_speed_10m_max: 11 },
          { wind_speed_10m_max: 5 },
        ],
        [],
      ],
    };
    const ms = MapFocusCharts.windMsForSegment(daily, 0, 3, 8, null);
    assert.equal(ms, 10);
  });

  it("renders snow card with strong wind marker", () => {
    const segments = [
      { labelKey: "前日15–18時（アメダス）", snowCm: 1 },
      { labelKey: "前日18–24時（アメダス）", snowCm: 1 },
      { labelKey: "0-5", snowMm: 4, rainMm: 0 },
      { labelKey: "6-10", snowMm: 3, rainMm: 0 },
      { labelKey: "11-15", snowMm: 1, rainMm: 0 },
      { labelKey: "16-20", snowMm: 0, rainMm: 0 },
      { labelKey: "21-24", snowMm: 0, rainMm: 0 },
      { labelKey: "next", snowMm: 0, rainMm: 0 },
    ];
    const html = MapFocusCharts.renderSnowCard(segments, {
      isJa: true,
      daily: {
        wind_bands: [
          [
            {},
            {},
            {},
            {},
            { wind_speed_10m_max: 40 },
          ],
          [],
        ],
      },
      targetDayOffset: 0,
      precipBarFillStyle: () => "background:#7fc8ff",
      WindBandsDisplay: require("../scripts/lib/wind-bands-display.js"),
    });
    assert.match(html, /map-focus-snow-card/);
    assert.match(html, /is-strong/);
  });

  it("renderTempCard empty for yesterday offset", () => {
    const html = MapFocusCharts.renderTempCard(
      { hourly_temp_2m: new Array(24).fill(-5) },
      -1,
      () => 0,
      true,
    );
    assert.equal(html, "");
  });
});