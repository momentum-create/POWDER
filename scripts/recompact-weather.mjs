#!/usr/bin/env node
/**
 * Re-apply compactWeatherCache to committed data/weather.json (no API fetch).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { compactWeatherCache, countResortEntries } = require("./lib/weather-cache-compact.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const weatherPath = path.join(__dirname, "..", "data", "weather.json");

const doc = JSON.parse(fs.readFileSync(weatherPath, "utf8"));
const cache = {};
for (const key of Object.keys(doc)) {
  if (/^\d+$/.test(key)) cache[key] = doc[key];
}
const before = fs.statSync(weatherPath).size;
const compacted = compactWeatherCache(cache);
fs.writeFileSync(weatherPath, JSON.stringify(compacted), "utf8");
const after = fs.statSync(weatherPath).size;
console.log(
  `recompact-weather: ${before} → ${after} bytes, ${countResortEntries(compacted)} resorts`,
);