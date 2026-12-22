"use strict";

const fs = require("fs");
const path = require("path");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  normalizeDoc,
  validateRun,
  trimRuns,
} = require("../scripts/snow-forecast-score-daily.js");

const accPath = path.join(__dirname, "..", "data", "snow-forecast-accuracy.json");

test("snow-forecast-accuracy.json parses and runs are valid", () => {
  const doc = normalizeDoc(JSON.parse(fs.readFileSync(accPath, "utf8")));
  assert.ok(Array.isArray(doc.runs));
  for (const r of doc.runs) {
    assert.ok(validateRun(r), `invalid run ${r && r.date}`);
    if (r.mae_lead0 != null) assert.ok(Number.isFinite(r.mae_lead0));
    if (r.stations != null) assert.ok(r.stations >= 0);
  }
});

test("trimRuns keeps newest by date", () => {
  const runs = [
    { date: "2026-01-01", scored_at: "x" },
    { date: "2026-01-02", scored_at: "x" },
    { date: "2026-01-03", scored_at: "x" },
  ];
  const out = trimRuns(runs, 2);
  assert.equal(out.length, 2);
  assert.equal(out[0].date, "2026-01-02");
});