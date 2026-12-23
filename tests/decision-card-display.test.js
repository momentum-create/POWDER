"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../scripts/lib/decision-card-display.js");

test("phase3.0: card only for today and tomorrow", () => {
  assert.equal(D.isEligibleDayOffset(0), true);
  assert.equal(D.isEligibleDayOffset(1), true);
  assert.equal(D.isEligibleDayOffset(-1), false);
  assert.equal(D.isEligibleDayOffset(2), false);
  assert.equal(D.buildDecisionCardModel({ dayOffset: -1, isJa: true }).enabled, false);
});

test("phase3.0: tomorrow drops overnight observed snow line", () => {
  const m = D.buildDecisionCardModel({
    dayOffset: 1,
    isJa: true,
    observedNightCm: 12,
    forecastDayCm: 8,
    rainDataKnown: false,
    powderScore: 60,
  });
  assert.equal(m.enabled, true);
  assert.ok(!m.lines.some((l) => l.includes("夜の新雪")));
  assert.ok(m.lines.some((l) => l.startsWith("日中")));
});

test("phase3.0: unknown rain is em dash not 雨なし", () => {
  const m = D.buildDecisionCardModel({
    dayOffset: 0,
    isJa: true,
    forecastDayCm: 5,
    rainDataKnown: false,
    powderScore: 80,
  });
  const rain = m.lines.find((l) => l.startsWith("雨リスク"));
  assert.ok(rain);
  assert.ok(!rain.includes("雨なし"));
  assert.match(rain, /—/);
});

test("phase3.0: missing wind shows em dash", () => {
  const m = D.buildDecisionCardModel({
    dayOffset: 0,
    isJa: true,
    forecastDayCm: 3,
    rainDataKnown: true,
    rainLevel: 0,
    morningWindKmh: null,
    powderScore: 55,
  });
  const wind = m.lines.find((l) => l.startsWith("朝の風"));
  assert.match(wind, /—/);
  assert.ok(!wind.includes("0km"));
});

test("phase3.0: verdict tiers", () => {
  assert.equal(D.powderVerdict(80, true).level, "go");
  assert.equal(D.powderVerdict(60, true).level, "caution");
  assert.equal(D.powderVerdict(40, true).level, "nogo");
  assert.equal(D.powderVerdict(null, true).level, "unknown");
});

test("phase1.9: verdict labels avoid overpromise (ref. wording)", () => {
  assert.match(D.powderVerdict(80, true).label, /参考/);
  assert.match(D.powderVerdict(80, false).label, /ref\./i);
  assert.doesNotMatch(D.powderVerdict(80, true).label, /行きやすめ/);
});