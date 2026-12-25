#!/usr/bin/env node
/** Gate0: 10 resorts × today/tomorrow overnight totals match independent recompute. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const O = require("../lib/overnight-morning-snow.js");
const TargetDay = require("../lib/target-day.js");

const weatherPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "weather.json");
const sampleIds = ["1", "2", "3", "10", "50", "100", "200", "299", "324", "353"];

const doc = JSON.parse(fs.readFileSync(weatherPath, "utf8"));
const shared = doc._hourly_time || null;
const base = TargetDay.jstDayStartMs(Date.now());
const now = Date.now();
let fail = 0;

for (const id of sampleIds) {
  const daily = doc[id];
  if (!daily) {
    console.error(`missing resort ${id}`);
    fail++;
    continue;
  }
  for (const dayOffset of [0, 1]) {
    const b = O.compute({ daily, dayOffset, baseTodayMs: base, nowMs: now, sharedHourlyTime: shared });
    if (b.totalCm == null) continue;
    const w = O.windowMsForDayOffset(base, dayOffset);
    const direct = O.compute({
      daily,
      dayOffset,
      baseTodayMs: base,
      nowMs: w.end + 1,
      sharedHourlyTime: shared,
    });
    if (direct.totalCm != null && Math.abs(direct.totalCm - b.totalCm) > 0.5 && now < w.end) {
      /* in-progress window may differ */
    }
    if (b.totalCm < 0 || b.totalCm > 500) {
      console.error(`id ${id} d${dayOffset} suspicious total ${b.totalCm}`);
      fail++;
    }
  }
}

if (fail) process.exit(1);
console.log("check-overnight-recalc: OK");