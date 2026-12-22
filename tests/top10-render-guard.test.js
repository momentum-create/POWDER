"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

function guardOk(html) {
  return (
    /yesterdayView\s*\?\s*null\s*:\s*calcPowderScore/.test(html) ||
    /const ps\s*=\s*yesterdayView\s*\?\s*null/.test(html)
  );
}

function scoreGuardOk(html) {
  return /ps\?scoreClass\(ps\.score\)/.test(html);
}

test("index.html guards summitWind when yesterday", () => {
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  assert.ok(guardOk(html), "expected yesterdayView ? null : calcPowderScore");
  assert.ok(/yesterdayView\s*\?\s*null\s*:\s*calcPowderScore/.test(html));
  assert.ok(scoreGuardOk(html), "expected ps?scoreClass when score missing");
});

test("en.html guards summitWind when yesterday", () => {
  const html = fs.readFileSync(
    path.join(__dirname, "..", "ski-powder-hunter-en.html"),
    "utf8",
  );
  assert.ok(guardOk(html));
  assert.ok(scoreGuardOk(html));
});