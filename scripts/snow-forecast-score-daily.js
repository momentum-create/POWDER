/**
 * 前日の Open-Meteo previous-runs 予測とアメダス実測を比較し
 * data/snow-forecast-accuracy.json に追記（フェーズ2.7）。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dailyDir = path.join(root, "data", "amedas-snow-daily");
const linksPath = path.join(root, "data", "amedas-snow-links.json");
const outPath = path.join(root, "data", "snow-forecast-accuracy.json");

const MAX_STATIONS = Number(process.env.SNOW_SCORE_MAX_STATIONS || 40);
const FETCH_DELAY_MS = Number(process.env.SNOW_SCORE_FETCH_DELAY_MS || 350);
const MAX_RUNS = Number(process.env.SNOW_SCORE_MAX_RUNS || 120);

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function normalizeDoc(doc) {
  if (!doc || typeof doc !== "object") return { meta: {}, runs: [] };
  if (!Array.isArray(doc.runs)) doc.runs = [];
  return doc;
}

function validateRun(row) {
  return (
    row &&
    typeof row === "object" &&
    typeof row.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(row.date) &&
    typeof row.scored_at === "string"
  );
}

function trimRuns(runs, maxRuns) {
  const cap = maxRuns != null ? maxRuns : MAX_RUNS;
  const sorted = [...runs].sort((a, b) => a.date.localeCompare(b.date));
  if (sorted.length <= cap) return sorted;
  return sorted.slice(sorted.length - cap);
}

async function main() {
  const links = JSON.parse(fs.readFileSync(linksPath, "utf8")).links;
  const stationIds = [
    ...new Set(
      Object.values(links)
        .filter((l) => l.usable)
        .map((l) => String(l.station_id)),
    ),
  ];
  const tbl = await (await fetch("https://www.jma.go.jp/bosai/amedas/const/amedastable.json")).json();
  const month = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 7);
  const dailyPath = path.join(dailyDir, month + ".json");
  if (!fs.existsSync(dailyPath)) {
    console.error("no daily file", dailyPath);
    process.exitCode = 0;
    return;
  }
  const days = JSON.parse(fs.readFileSync(dailyPath, "utf8")).days;
  const yIso = new Date(Date.now() + 9 * 3600000 - 86400000).toISOString().slice(0, 10);
  const obs = days[yIso];
  if (!obs) {
    console.error("no obs for", yIso);
    process.exitCode = 0;
    return;
  }
  let prev = normalizeDoc(
    (() => {
      try {
        return JSON.parse(fs.readFileSync(outPath, "utf8"));
      } catch {
        return { runs: [] };
      }
    })(),
  );
  const row = { date: yIso, scored_at: new Date().toISOString(), stations: 0, mae_lead0: null };
  const pairs = [];
  for (const id of stationIds.slice(0, MAX_STATIONS)) {
    if (!tbl[id] || !obs.stations[id]) continue;
    const o = obs.stations[id].snowfall_cm;
    if (o == null) continue;
    const lat = tbl[id].lat[0] + tbl[id].lat[1] / 60;
    const lon = tbl[id].lon[0] + tbl[id].lon[1] / 60;
    const elev = tbl[id].alt;
    const u = `https://previous-runs-api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&elevation=${elev}&hourly=snowfall_previous_day1&start_date=${yIso}&end_date=${yIso}&timezone=Asia%2FTokyo`;
    const res = await fetch(u);
    if (!res.ok) continue;
    const j = await res.json();
    if (!j.hourly?.snowfall_previous_day1) continue;
    const fc = j.hourly.snowfall_previous_day1.reduce((s, v) => s + (v || 0), 0);
    pairs.push({ o, fc });
    await sleep(FETCH_DELAY_MS);
  }
  if (pairs.length) {
    row.stations = pairs.length;
    row.mae_lead0 =
      Math.round((pairs.reduce((s, p) => s + Math.abs(p.fc - p.o), 0) / pairs.length) * 100) / 100;
  } else {
    console.error("no pairs scored for", yIso);
    process.exitCode = 0;
    return;
  }
  prev.runs = (prev.runs || []).filter((r) => r.date !== yIso);
  prev.runs.push(row);
  prev.runs = trimRuns(prev.runs);
  prev.meta = Object.assign({}, prev.meta, {
    updated_at: new Date().toISOString(),
    note: "mae_lead0: |previous_day1 snowfall sum − AMeDAS daily snowfall_cm| の平均（観測点サンプル）",
  });
  fs.writeFileSync(outPath, JSON.stringify(prev, null, 2) + "\n", "utf8");
  console.error("Wrote", outPath, row);
}

if (require.main === module) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}

module.exports = { normalizeDoc, validateRun, trimRuns };