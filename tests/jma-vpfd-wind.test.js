"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Jma = require("../scripts/lib/jma-vpfd-wind.js");

test("parseMsRange", () => {
  const r = Jma.parseMsRange("3 5");
  assert.equal(r.midMs, 4);
});

test("morningDaytimeKmh on sample slots", () => {
  const parsed = {
    slots: [
      { time: { dateTime: "2026-12-22T09:00:00+09:00" }, wind: { speed: 2, range: "3 5" } },
      { time: { dateTime: "2026-12-22T15:00:00+09:00" }, wind: { speed: 4, range: "5 8" } },
    ],
  };
  const w = Jma.morningDaytimeKmh(parsed, "2026-12-22");
  assert.ok(w.morning != null);
  assert.ok(w.daytime != null);
});