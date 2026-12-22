"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const S = require("../scripts/lib/snow-forecast-display.js");

test("cmRangeForLead widens point estimate for today/tomorrow", () => {
  const r = S.cmRangeForLead(0, 10, null);
  assert.ok(r);
  assert.ok(r.lo < 10);
  assert.ok(r.hi > 10);
});

test("formatSnowByLead uses range for lead 0", () => {
  const t = S.formatSnowByLead(0, 10, true, null);
  assert.match(t, /–/);
  assert.match(t, /cm$/);
});

test("formatSnowByLead trend for lead 3+", () => {
  assert.equal(S.formatSnowByLead(3, 2, true, null), "雪弱");
  assert.equal(S.formatSnowByLead(3, 8, false, null), "some snow");
});