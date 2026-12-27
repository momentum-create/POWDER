"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const Y = require("../scripts/lib/yesterday-snow-display");

test("values: total24h and totalClose", () => {
  assert.deepEqual(
    Y.values({ totalClose: 1.2, total24h: 22 }),
    { h24: 22, h1524: 1.2 }
  );
  assert.deepEqual(Y.values(null), { h24: null, h1524: null });
});

test("topCardScoreHtml: dual cells and sort tag (JA)", () => {
  const html = Y.topCardScoreHtml({ totalClose: 0.6, total24h: 22 }, false);
  assert.match(html, /yest-dual-score/);
  assert.match(html, /24時間/);
  assert.match(html, /15–24時/);
  assert.match(html, /22/);
  assert.match(html, /0\.6/);
  assert.match(html, /並び/);
});

test("listScoreHtml: compact (EN)", () => {
  const html = Y.listScoreHtml({ totalClose: 18, total24h: 42 }, true);
  assert.match(html, /yest-dual-score--compact/);
  assert.match(html, /24h/);
  assert.match(html, /15–24/);
});

test("waiting state", () => {
  const html = Y.topCardScoreHtml(null, false);
  assert.match(html, /yest-dual-score--waiting/);
  assert.match(html, /観測待ち/);
});