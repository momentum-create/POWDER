"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const D = require("../scripts/lib/decision-card-display.js");

test("A-card: only today and tomorrow", () => {
  assert.equal(D.isEligibleDayOffset(0), true);
  assert.equal(D.isEligibleDayOffset(1), true);
  assert.equal(D.isEligibleDayOffset(-1), false);
  assert.equal(D.buildDecisionCardModel({ dayOffset: -1, isJa: true }).enabled, false);
});

test("A-card: operating and overnight lines", () => {
  const m = D.buildDecisionCardModel({
    dayOffset: 1,
    isJa: true,
    operatingLine: "営業期間内（登録データ）",
    overnightLine: "今夜〜明朝 12cm",
    depthLine: "積雪 80cm  公式 12/24",
    morningWindKmh: 18,
    morningTempC: -8,
    rainLevel: 0,
    rainDataKnown: true,
    forecastBiasNote: "予報は少なめに出ることがあります",
  });
  assert.equal(m.enabled, true);
  assert.ok(m.lines.some((l) => l.includes("営業期間内")));
  assert.ok(m.lines.some((l) => l.includes("今夜〜明朝")));
  assert.ok(m.lines.some((l) => l.startsWith("明朝")));
  assert.ok(m.lines.some((l) => l.includes("予報は少なめ")));
  assert.ok(!m.lines.some((l) => l.startsWith("判定")));
});

test("A-card: unknown rain is em dash not 雨なし", () => {
  const m = D.buildDecisionCardModel({
    dayOffset: 0,
    isJa: true,
    overnightLine: "今夜〜明朝 —",
    rainDataKnown: false,
    morningWindKmh: 10,
  });
  const dawn = m.lines.find((l) => l.startsWith("明朝"));
  assert.ok(dawn);
  assert.match(dawn, /雨 —/);
});

test("A-card: strong wind note at 10m/s+", () => {
  const m = D.buildDecisionCardModel({
    dayOffset: 0,
    isJa: true,
    morningWindKmh: 40,
    rainDataKnown: true,
    rainLevel: 0,
  });
  const dawn = m.lines.find((l) => l.startsWith("明朝"));
  assert.match(dawn, /運行は公式で確認/);
});