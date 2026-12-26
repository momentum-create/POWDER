"use strict";
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const ResortLivecam = require("../scripts/lib/resort-livecam.js");

describe("ResortLivecam", () => {
  const map = {
    "202": {
      url: "https://www.oze-iwakura.co.jp/ski/slopeguide/live/",
      verified_at: "2026-12-26",
    },
  };

  it("urlFor accepts official https urls", () => {
    assert.match(ResortLivecam.urlFor(202, map), /oze-iwakura/);
    assert.equal(ResortLivecam.urlFor(999, map), null);
  });

  it("rejects aggregator domains", () => {
    const bad = { "1": { url: "https://steep.jp/livecam/", verified_at: "x" } };
    assert.equal(ResortLivecam.urlFor(1, bad), null);
  });

  it("linkHtml includes rel and aria-label", () => {
    const html = ResortLivecam.linkHtml(202, map, true);
    assert.match(html, /ライブカメラ/);
    assert.match(html, /noopener noreferrer/);
    assert.match(html, /aria-label=/);
    assert.equal(ResortLivecam.linkHtml(999, map, true), "");
  });

  it("rowHtml wraps link", () => {
    assert.match(ResortLivecam.rowHtml(202, map, false), /popup-livecam-row/);
    assert.match(ResortLivecam.rowHtml(202, map, false), /Live camera/);
  });

  it("accepts skiday provider urls", () => {
    const sd = {
      "38": {
        url: "https://skiday.app/livecam/canmore",
        verified_at: "2026-12-26",
        provider: "skiday",
      },
    };
    assert.match(ResortLivecam.urlFor(38, sd), /skiday\.app/);
    assert.match(ResortLivecam.linkHtml(38, sd, true), /SKIDAY/);
  });

  it("accepts weathernews provider urls", () => {
    const wni = {
      "341": {
        url: "https://weathernews.jp/ski/spot/35437/",
        verified_at: "2026-12-26",
        provider: "weathernews",
      },
    };
    assert.match(ResortLivecam.urlFor(341, wni), /weathernews\.jp/);
    assert.match(ResortLivecam.linkHtml(341, wni, true), /ウェザーニュース/);
  });
});