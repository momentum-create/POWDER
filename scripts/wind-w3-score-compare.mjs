/**
 * W3: 風入力を日最大→6–10帯に変えたときのスコア差（簡易・クライアント式の複製）。
 * node scripts/wind-w3-score-compare.mjs
 */
import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");

const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const weatherPath = path.join(root, "data", "weather.json");

function extractResorts() {
  const startMarker = "const RESORTS = ";
  const startIdx = html.indexOf(startMarker);
  let pos = startIdx + startMarker.length;
  let depth = 1;
  const begin = pos;
  pos++;
  while (pos < html.length && depth > 0) {
    const ch = html[pos];
    if (ch === "[" || ch === "{") depth++;
    else if (ch === "]" || ch === "}") depth--;
    pos++;
  }
  return JSON.parse(html.slice(begin, pos));
}

const wbdSrc = fs.readFileSync(
  path.join(root, "scripts", "lib", "wind-bands-display.js"),
  "utf8",
);
const wbdCtx = { globalThis: {} };
wbdCtx.globalThis = wbdCtx;
vm.runInNewContext(wbdSrc, wbdCtx);
const WindBandsDisplay = wbdCtx.globalThis.WindBandsDisplay;

const ELEV_850 = 1500;
function summitFromSurface(daily, topElev, dayIdx, surfaceKmh) {
  const wind850 = daily.wind_speed_850hPa_max?.[dayIdx] ?? null;
  const summitElev = topElev || 500;
  let summitWind;
  if (wind850 !== null && summitElev > 100) {
    const t = Math.min(1, Math.max(0, (summitElev - 10) / (ELEV_850 - 10)));
    summitWind = surfaceKmh * (1 - t) + wind850 * t;
  } else {
    summitWind = surfaceKmh * Math.pow(Math.max(summitElev, 10) / 10, 0.2);
  }
  return Math.round(summitWind);
}

function windPenaltyFromSummit(summitKmh) {
  return Math.max(0, Math.min(55, (summitKmh - 20) * 1.8));
}

function getDayIndex(daily, dayOffset) {
  if (dayOffset === -1) return null;
  if (!daily?.snowfall_sum) return dayOffset;
  return dayOffset + (daily.snowfall_sum.length > 7 ? 1 : 0);
}

const resorts = extractResorts();
const byId = Object.fromEntries(resorts.map((r) => [String(r.id), r]));
const weather = fs.existsSync(weatherPath)
  ? JSON.parse(fs.readFileSync(weatherPath, "utf8"))
  : {};

const offsets = [0, 1];
const rows = [];

for (const off of offsets) {
  let withBands = 0;
  let changed = 0;
  let maxDelta = 0;
  for (const [id, daily] of Object.entries(weather)) {
    if (!daily?.snowfall_sum) continue;
    const r = byId[id];
    if (!r) continue;
    const dayIdx = getDayIndex(daily, off);
    if (dayIdx == null || dayIdx < 0) continue;
    const morningBand = WindBandsDisplay.bandAt(daily, off, 1);
    const newSurf = morningBand?.wind_speed_10m_max;
    if (newSurf == null) continue;
    withBands++;
    const oldSurf = daily.wind_speed_10m_max?.[dayIdx] ?? 0;
    const oldSummit = summitFromSurface(daily, r.elevation?.top, dayIdx, oldSurf);
    const newSummit = summitFromSurface(daily, r.elevation?.top, dayIdx, newSurf);
    const delta = windPenaltyFromSummit(oldSummit) - windPenaltyFromSummit(newSummit);
    if (Math.abs(delta) >= 0.5) {
      changed++;
      maxDelta = Math.max(maxDelta, Math.abs(delta));
      if (rows.length < 12 && Math.abs(delta) >= 3) {
        rows.push({
          id,
          name: r.name?.slice(0, 14),
          off,
          oldSurf,
          newSurf,
          delta: Math.round(delta),
        });
      }
    }
  }
  console.log(
    `offset ${off}: wind_bands 6–10 input=${withBands} resorts, penalty changed>=0.5: ${changed}, max |Δpenalty|≈${maxDelta.toFixed(1)}`,
  );
}

if (rows.length) {
  console.log("\nLargest score wind-penalty deltas (sample):");
  for (const row of rows) {
    console.log(
      `  id ${row.id} ${row.name} d+${row.off}: 10m ${row.oldSurf}→${row.newSurf}km/h, penalty relief ~${row.delta}pts`,
    );
  }
} else {
  console.log("\n(no wind_bands in weather.json yet, or no penalty deltas — run update-weather after W1 fetch)");
}