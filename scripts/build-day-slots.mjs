#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const TargetDay = require("./lib/target-day.js");
const { compactWeatherCache } = require("./lib/weather-cache-compact.js");
const { buildDoc } = require("./lib/day-period-slots.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const weatherPath = path.join(root, "data", "weather.json");
const outPath = path.join(root, "data", "day-slots.json");

function loadPreviousDaySlots() {
  try {
    return JSON.parse(fs.readFileSync(outPath, "utf8"));
  } catch (_) {
    return null;
  }
}

function main() {
  const raw = JSON.parse(fs.readFileSync(weatherPath, "utf8"));
  const base = TargetDay.jstDayStartMs(Date.now());
  const doc = buildDoc(raw, base, loadPreviousDaySlots());
  fs.writeFileSync(outPath, JSON.stringify(doc), "utf8");
  const kb = Math.round(fs.statSync(outPath).size / 1024);
  console.log(`build-day-slots: wrote ${outPath} (${kb} KB, base ${doc.meta.base_jst})`);
  if (kb > 300) {
    console.error("build-day-slots: WARN exceeds 300KB soft cap");
    process.exit(1);
  }
}

main();