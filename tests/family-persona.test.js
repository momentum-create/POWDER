"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../scripts/lib/family-persona.js");

test("family-friendly uses beginner percent threshold", () => {
  assert.equal(F.isFamilyFriendly({ runs: { beginner: 29 } }), false);
  assert.equal(F.isFamilyFriendly({ runs: { beginner: 30 } }), true);
  assert.equal(F.isFamilyFriendly({ id: 1 }), false);
});

test("beginner badge text", () => {
  assert.match(F.beginnerBadgeText({ runs: { beginner: 35 } }, true), /35/);
  assert.match(F.beginnerBadgeText({ runs: { beginner: 35 } }, false), /Beginner/);
});