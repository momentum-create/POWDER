#!/usr/bin/env node
/**
 * Guardrail: static weather.json should stay bounded after compact (phase 2.6).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const { countResortEntries } = require("../lib/weather-cache-compact.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const weatherPath = path.join(__dirname, "..", "..", "data", "weather.json");

/** Soft cap; re-evaluate if hourly fields grow (rain/temp for cards). */
const MAX_BYTES = 1_350_000;
const MIN_RESORTS = 400;

function main() {
  if (!fs.existsSync(weatherPath)) {
    console.log("check-weather-json-size: skip (no data/weather.json)");
    return;
  }
  const buf = fs.readFileSync(weatherPath);
  const doc = JSON.parse(buf.toString("utf8"));
  const resorts = countResortEntries(doc);
  if (resorts < MIN_RESORTS) {
    console.error(`check-weather-json-size: only ${resorts} resorts (need ${MIN_RESORTS})`);
    process.exit(1);
  }
  if (buf.length > MAX_BYTES) {
    console.error(
      `check-weather-json-size: ${buf.length} bytes exceeds ${MAX_BYTES} — run fetch-weather-hourly (compact on write)`,
    );
    process.exit(1);
  }
  console.log(
    `check-weather-json-size: OK (${buf.length} bytes, ${resorts} resorts${doc._v ? ", compact _v=1" : ""})`,
  );
}

main();