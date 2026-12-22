const fs = require("fs");
const path = require("path");
const vm = require("vm");
const test = require("node:test");
const assert = require("node:assert/strict");

function loadWindBands() {
  const src = fs.readFileSync(
    path.join(__dirname, "..", "scripts", "lib", "wind-bands-display.js"),
    "utf8",
  );
  const ctx = { window: {}, globalThis: {} };
  ctx.window = ctx.globalThis;
  vm.runInNewContext(src, ctx);
  return ctx.window.WindBandsDisplay;
}

test("bandForSegmentIndex maps today 6-10 to offset 0 band 1", () => {
  const W = loadWindBands();
  const daily = {
    wind_bands: [
      [
        { wind_speed_10m_max: 1, wind_gusts_10m_max: 2 },
        { wind_speed_10m_max: 12, wind_gusts_10m_max: 20 },
        { wind_speed_10m_max: 3, wind_gusts_10m_max: 4 },
        { wind_speed_10m_max: 5, wind_gusts_10m_max: 6 },
        { wind_speed_10m_max: 7, wind_gusts_10m_max: 8 },
      ],
      [
        { wind_speed_10m_max: 9, wind_gusts_10m_max: 10 },
        { wind_speed_10m_max: 25, wind_gusts_10m_max: 30 },
        null,
        null,
        null,
      ],
    ],
  };
  const b = W.bandForSegmentIndex(daily, 0, W.DAY_BAND_START + 1, 8);
  assert.equal(b.wind_speed_10m_max, 12);
  const tom = W.bandForSegmentIndex(daily, 1, W.DAY_BAND_START + 1, 7);
  assert.equal(tom.wind_speed_10m_max, 25);
  const next = W.bandForSegmentIndex(daily, 0, W.DAY_BAND_START + 5, 8);
  assert.equal(next.wind_speed_10m_max, 9);
  assert.equal(W.bandForSegmentIndex(daily, 2, W.DAY_BAND_START, 7), null);
});

test("wind_bands index follows stale 8-day snowfall_sum shift", () => {
  const W = loadWindBands();
  const daily = {
    snowfall_sum: [0, 0, 0, 0, 0, 0, 0, 0],
    wind_bands: [
      [{ wind_speed_10m_max: 3, wind_gusts_10m_max: 4 }, null, null, null, null],
      [{ wind_speed_10m_max: 18, wind_gusts_10m_max: 22 }, null, null, null, null],
    ],
  };
  assert.equal(W.windBandStoreIndex(daily, 0), 1);
  assert.equal(W.bandAt(daily, 0, 0).wind_speed_10m_max, 18);
  assert.equal(W.windBandStoreIndex(daily, 1), null);
});