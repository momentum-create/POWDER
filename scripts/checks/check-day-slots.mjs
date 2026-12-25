#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const slotsPath = path.join(root, "data", "day-slots.json");
const weatherPath = path.join(root, "data", "weather.json");

if (!fs.existsSync(slotsPath)) {
  console.error("check-day-slots: missing data/day-slots.json — run node scripts/build-day-slots.mjs");
  process.exit(1);
}

const slots = JSON.parse(fs.readFileSync(slotsPath, "utf8"));
const weather = JSON.parse(fs.readFileSync(weatherPath, "utf8"));
const kb = Math.round(fs.statSync(slotsPath).size / 1024);
if (kb > 300) {
  console.error(`check-day-slots: size ${kb}KB exceeds 300KB cap`);
  process.exit(1);
}

if (!slots.meta || !slots.resorts) {
  console.error("check-day-slots: invalid shape");
  process.exit(1);
}

let resortKeys = Object.keys(weather).filter((k) => /^\d+$/.test(k));
let slotKeys = Object.keys(slots.resorts);
if (slotKeys.length < resortKeys.length * 0.95) {
  console.error(`check-day-slots: resort count mismatch ${slotKeys.length} vs ${resortKeys.length}`);
  process.exit(1);
}

const sample = slotKeys.slice(0, 3);
for (const id of sample) {
  const d0 = slots.resorts[id]["0"];
  if (!d0) continue;
  const snowN = d0.n != null ? d0.n : d0.night_total && d0.night_total.snow_cm;
  if (snowN != null && snowN < 0) {
    console.error(`check-day-slots: negative night snow id=${id}`);
    process.exit(1);
  }
  for (const key of ["t", "d", "a", "p", "tonight", "dawn", "am", "pm"]) {
    const sl = d0[key];
    if (!sl) continue;
    const snow = Array.isArray(sl) ? sl[0] : sl.snow_cm;
    if (snow != null && snow < 0) {
      console.error(`check-day-slots: negative snow id=${id}`);
      process.exit(1);
    }
  }
}

console.log(`check-day-slots: OK (${kb} KB, ${slotKeys.length} resorts)`);