"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const ResortSearchMatch = require("../scripts/lib/resort-search-match.js");
const wanakana = require("wanakana");

const namesEn = { 12: "KIRORO Snow World", 19: "Niseko HANAZONO Resort" };

test("phase4.3: katakana query matches hiragana in name", () => {
  const resort = { id: 99, name: "ニセコグラン・ヒラフ", pref: "北海道" };
  assert.equal(
    ResortSearchMatch.matches(resort, "ニセコ", { wanakana }),
    true,
  );
  assert.equal(
    ResortSearchMatch.matches(resort, "にせこ", { wanakana }),
    true,
  );
});

test("phase4.3: romaji matches English resort label", () => {
  const resort = { id: 12, name: "キロロスノーワールド", pref: "北海道" };
  assert.equal(
    ResortSearchMatch.matches(resort, "kiroro", {
      wanakana,
      resortNamesEn: namesEn,
    }),
    true,
  );
});

test("phase4.3: prefecture romaji on Japanese page", () => {
  const resort = { id: 1, name: "テスト", pref: "北海道" };
  assert.equal(ResortSearchMatch.matches(resort, "hokkaido", { wanakana }), true);
});

test("phase4.3: empty query matches all", () => {
  const resort = { id: 1, name: "テスト", pref: "北海道" };
  assert.equal(ResortSearchMatch.matches(resort, "", { wanakana }), true);
  assert.equal(ResortSearchMatch.matches(resort, "   ", { wanakana }), true);
});