"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const ObservedOvernightDisplay = require("../scripts/lib/observed-overnight-display.js");

test("phase3.4: tomorrow drops observed overnight cm", () => {
  assert.equal(ObservedOvernightDisplay.overnightCmForCard(1, 12), null);
  assert.equal(ObservedOvernightDisplay.overnightCmForCard(0, 12), 12);
});