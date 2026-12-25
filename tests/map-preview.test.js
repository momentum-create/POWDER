"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const MapPreview = require("../scripts/lib/map-preview.js");

test("map preview: missing snow uses em dash not zero", () => {
  assert.match(MapPreview.formatSnowCm(null, true, false), /\u2014/);
  assert.match(MapPreview.formatSnowCm(undefined, false, false), /\u2014/);
  assert.match(MapPreview.formatSnowCm(0, true, false), /0cm/);
  assert.match(MapPreview.formatSnowCm(0, false, false), /0 cm/);
});

test("map preview: yesterday label", () => {
  assert.match(MapPreview.formatSnowCm(3, true, true), /3cm/);
  assert.match(MapPreview.buildAriaLabel({ isJa: true, name: "A", pref: "B", snowCm: null, isYesterday: true }), /\u2014/);
});

test("map preview: tooltip shows snow without model source suffix", () => {
  const ctx = {
    isJa: false,
    name: "Niseko",
    pref: "Hokkaido",
    snowCm: 12,
    sourceTitle: "Open-Meteo",
    inSeason: true,
    isYesterday: false,
  };
  assert.match(MapPreview.buildTooltipLabel(ctx), /Niseko/);
  assert.doesNotMatch(MapPreview.buildTooltipLabel(ctx), /Open-Meteo/);
  assert.match(MapPreview.buildTooltipHtml(ctx), /map-pin-tooltip__snow/);
  assert.match(MapPreview.buildAriaLabel(ctx), /12/);
});

test("map preview: pruneOrphanPinTooltips clears stale nodes", () => {
  const removed = [];
  const el = { parentNode: { removeChild: (n) => removed.push(n) } };
  const map = {
    getPane: () => ({
      querySelectorAll: () => [el],
    }),
  };
  MapPreview.pruneOrphanPinTooltips(map);
  assert.equal(removed.length, 1);
});

test("map preview: JMA source still shown in tooltip", () => {
  const ctx = {
    isJa: true,
    name: "A",
    pref: "B",
    snowCm: 5,
    sourceTitle: "気象庁観測",
    inSeason: true,
    isYesterday: false,
  };
  assert.match(MapPreview.buildTooltipLabel(ctx), /気象庁/);
  assert.match(
    MapPreview.buildAriaLabel({ isJa: true, name: "\u5e7f", pref: "\u5317\u6d77\u9053", snowCm: 1, inSeason: false }),
    /\u55b6\u696d\u671f\u9593\u5916/,
  );
});