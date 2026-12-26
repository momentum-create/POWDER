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

  it("buildDetailTable today has 5 rows; missing row vs wind", () => {
    const html = SlotCardDisplay.buildDetailTable(slots, true, {
      dayOffset: 0,
      eveningSlot: { snow_cm: 1, wind_max_ms: 8, rain_mm: 0, temp_min_c: -1 },
    });
    assert.equal((html.match(/<tbody>[\s\S]*?<\/tbody>/) || [""])[0].match(/<tr>/g).length, 5);
    assert.match(html, /昨夜 15–24/);
    assert.match(html, /今夜 15–24/);
    const htmlMissing = SlotCardDisplay.buildDetailTable(
      { dawn: slots.dawn, am: slots.am, pm: slots.pm },
      true,
      { dayOffset: 0, eveningSlot: { snow_cm: 0, wind_max_ms: null, rain_mm: 0 } },
    );
    assert.match(htmlMissing, /<td>—<\/td>/);
    assert.match(htmlMissing, /取得できず/);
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

  it("buildSlotBlockHtml shows livecam link only when detail open", () => {
    const link = '<a class="resort-livecam-link" href="https://example.test/cam">x</a>';
    const closed = SlotCardDisplay.buildSlotBlockHtml({
      slots,
      rank: 1,
      maxNightCm: 20,
      operating: { key: "open" },
      isJa: true,
      detailOpen: false,
      resortId: 42,
      livecamLinkHtml: link,
    });
    assert.doesNotMatch(closed, /resort-livecam-link/);
    const open = SlotCardDisplay.buildSlotBlockHtml({
      slots,
      rank: 1,
      maxNightCm: 20,
      operating: { key: "open" },
      isJa: true,
      detailOpen: true,
      resortId: 42,
      dayOffset: 0,
      livecamLinkHtml: link,
    });
    assert.match(open, /top-card-slot-livecam/);
    assert.match(open, /resort-livecam-link/);
  });
});