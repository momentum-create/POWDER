"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

test("phase3.1: VPFD prefetch suspends TOP render once", async () => {
  const G = require("../scripts/lib/top-render-guard.js");
  const P = require("../scripts/lib/jma-vpfd-prefetch.js");
  G.resetForTests();
  P.resetForTests();
  let renders = 0;
  globalThis.renderTop10 = function () {
    renders++;
  };

  let fetchN = 0;
  await P.prefetchJmaVpfdForResorts(
    [{ id: 1 }, { id: 2 }],
    function () {
      return "011000";
    },
    function () {
      fetchN++;
      return Promise.resolve({ ok: true, json: async () => ({}) });
    },
  );
  assert.equal(fetchN, 1);
  assert.equal(renders, 1);
  assert.ok(P.getCache()["011000"]);
});

test("phase3.1: renderTop10 re-entry queues one follow-up", () => {
  const G = require("../scripts/lib/top-render-guard.js");
  G.resetForTests();
  let runs = 0;
  function paint() {
    if (!G.enterRender()) return;
    try {
      runs++;
      if (runs === 1) paint();
    } finally {
      G.leaveRender();
    }
  }
  globalThis.renderTop10 = paint;
  paint();
  assert.equal(runs, 2);
});