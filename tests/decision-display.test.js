"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const DD = require("../scripts/lib/decision-display.js");

test("formatSnowByLead widens near days", () => {
  assert.match(DD.formatSnowByLead(0, 10, true), /cm/);
  assert.equal(DD.formatSnowByLead(3, 20, true), "雪多め");
});

test("wind caution when calm morning strong day", () => {
  assert.equal(DD.windCautionHeadline(15, 40, true), "風に注意:昼から");
});

test("top card html escapes", () => {
  const html = DD.topCardDecisionHtml({ headline: "<x>", isJa: true });
  assert.match(html, /&lt;x&gt;/);
});