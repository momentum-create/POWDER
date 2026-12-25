"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const SlotCardDisplay = require("../scripts/lib/slot-card-display.js");

describe("SlotCardDisplay", () => {
  const slots = {
    night_total: { snow_cm: 12, hours: 10 },
    tonight: { snow_cm: 5, wind_max_ms: 3, rain_mm: 0, temp_min_c: -4 },
    dawn: { snow_cm: 7, wind_max_ms: 4, rain_mm: 0, temp_min_c: -5 },
    am: { snow_cm: 0, wind_max_ms: 5, rain_mm: 0, temp_min_c: -2 },
    pm: { snow_cm: 0, wind_max_ms: 12, rain_mm: 0, temp_min_c: 1 },
  };

  it("flags strong wind PM", () => {
    const lab = SlotCardDisplay.slotLabel(slots.pm, true);
    assert.equal(lab.bad, true);
    assert.match(lab.w, /強風/);
    assert.match(SlotCardDisplay.windTempLine(slots.am, true), /最大風/);
  });

  it("glance AM OK when PM bad only", () => {
    const g = SlotCardDisplay.glance(2, slots, "open", true);
    assert.match(g, /午前向き/);
  });

  it("buildSlotBlockHtml includes night cm and detail toggle", () => {
    const html = SlotCardDisplay.buildSlotBlockHtml({
      slots,
      rank: 1,
      maxNightCm: 20,
      operating: { key: "open" },
      isJa: true,
      detailOpen: false,
      resortId: 42,
    });
    assert.match(html, /12<small>cm<\/small>/);
    assert.match(html, /toggleTopSlotDetail\(42/);
    assert.match(html, /top-card-slot-cell--warn/);
  });
});