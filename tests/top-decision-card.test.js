"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const TopDecisionCard = require("../scripts/lib/top-decision-card.js");

test("top decision card: A layout renders", () => {
  const html = TopDecisionCard.buildHtml({
    dayOffset: 0,
    isJa: true,
    operatingLine: "営業期間内（登録データ）",
    overnightLine: "今夜〜明朝 10cm",
    depthLine: "積雪 50cm  公式 12/24",
    morningWindKmh: 18,
    morningTempC: -5,
    rainDataKnown: true,
    rainLevel: 0,
    forecastBiasNote: "予報は少なめに出ることがあります",
    resortUrl: "https://example.com/resort",
    weatherStale: false,
  });
  assert.ok(html.includes('data-decision-card="1"'));
  assert.ok(html.includes("ゲレンデの状況"));
  assert.ok(html.includes("https://example.com/resort"));
  assert.ok(!html.includes("jartic"));
  assert.ok(!html.includes("<script"));
});

test("rainLevelFromHourly: mixed ratio", () => {
  const snow = new Array(48).fill(1);
  const rain = new Array(48).fill(0);
  for (let i = 24; i < 48; i++) rain[i] = 3;
  const r = TopDecisionCard.rainLevelFromHourly(1, snow, rain);
  assert.equal(r.rainDataKnown, true);
  assert.equal(r.rainLevel, 2);
});