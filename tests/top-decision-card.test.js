"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const TopDecisionCard = require("../scripts/lib/top-decision-card.js");

test("top decision card: gated model renders escaped HTML", () => {
  const html = TopDecisionCard.buildHtml({
    dayOffset: 0,
    isJa: true,
    forecastDayCm: 8,
    rainDataKnown: false,
    powderScore: 80,
    morningWindKmh: null,
    daytimeWindKmh: null,
    observedNightCm: 5,
    resortUrl: "https://example.com/resort",
    weatherStale: false,
  });
  assert.ok(html.includes('data-decision-card="1"'));
  assert.ok(html.includes("条件良好（参考）"));
  assert.ok(html.includes("https://example.com/resort"));
  assert.ok(!html.includes("<script"));
});

test("top decision card: tomorrow has no overnight row", () => {
  const html = TopDecisionCard.buildHtml({
    dayOffset: 1,
    isJa: true,
    observedNightCm: 12,
    forecastDayCm: 6,
    rainDataKnown: true,
    rainLevel: 0,
    powderScore: 70,
    morningWindKmh: 20,
    daytimeWindKmh: 30,
  });
  assert.ok(!html.includes("夜の新雪"));
  assert.ok(html.includes("日中"));
});

test("rainLevelFromHourly: mixed ratio", () => {
  const snow = new Array(48).fill(1);
  const rain = new Array(48).fill(0);
  for (let i = 24; i < 48; i++) rain[i] = 3;
  const r = TopDecisionCard.rainLevelFromHourly(1, snow, rain);
  assert.equal(r.rainDataKnown, true);
  assert.equal(r.rainLevel, 2);
});