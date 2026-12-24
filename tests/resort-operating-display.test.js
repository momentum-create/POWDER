"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const R = require("../scripts/lib/resort-operating-display.js");

test("Tateyama mountain off-season Dec 24", () => {
  const cache = {
    353: { open: "04-15", close: "11-30", verified: true },
  };
  const resort = { id: 353 };
  const dec = new Date("2026-12-24T12:00:00+09:00");
  assert.equal(R.isRankingOperatingEligible(resort, cache, dec), false);
});

test("unknown operating still eligible", () => {
  const resort = { id: 999 };
  assert.equal(R.isRankingOperatingEligible(resort, {}, new Date()), true);
  assert.equal(R.operatingStatus(resort, {}).key, "unknown");
});