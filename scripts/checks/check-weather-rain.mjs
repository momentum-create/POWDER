#!/usr/bin/env node
/** 公開 weather.json に rain / temp / fetched_at が含まれるか（サンプル施設） */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const weatherPath = path.join(root, "data", "weather.json");

function main() {
  if (!fs.existsSync(weatherPath)) {
    console.warn("check-weather-rain: skip (no data/weather.json)");
    return;
  }
  const doc = JSON.parse(fs.readFileSync(weatherPath, "utf8"));
  const id = Object.keys(doc).find((k) => /^\d+$/.test(k) && doc[k]?.hourly_snowfall);
  if (!id) {
    console.error("check-weather-rain: no resort sample");
    process.exit(1);
  }
  const daily = doc[id];
  const errs = [];
  if (!Array.isArray(daily.hourly_rain) || daily.hourly_rain.length < 48) {
    errs.push("hourly_rain missing or short");
  }
  if (!Array.isArray(daily.hourly_temp_2m) || daily.hourly_temp_2m.length < 48) {
    errs.push("hourly_temp_2m missing or short");
  }
  if (!daily.fetched_at) errs.push("fetched_at missing");
  if (errs.length) {
    console.error("check-weather-rain: FAIL", errs.join("; "));
    process.exit(1);
  }
  console.log("check-weather-rain: OK (sample id", id + ")");
}

main();