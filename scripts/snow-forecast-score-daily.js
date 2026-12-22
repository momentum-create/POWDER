/**
 * 前日の Open-Meteo 予測とアメダス実測を比較し data/snow-forecast-accuracy.json に追記。
 * CI 手動または日次実行想定。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const dailyDir = path.join(root, "data", "amedas-snow-daily");
const linksPath = path.join(root, "data", "amedas-snow-links.json");
const outPath = path.join(root, "data", "snow-forecast-accuracy.json");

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
    return;
  }
  const days = JSON.parse(fs.readFileSync(dailyPath, "utf8")).days;
  const yIso = new Date(Date.now() + 9 * 3600000 - 86400000).toISOString().slice(0, 10);
  const obs = days[yIso];
  if (!obs) {
    console.error("no obs for", yIso);
    return;
  }
  let prev;
  try {
    prev = JSON.parse(fs.readFileSync(outPath, "utf8"));
  } catch {
    prev = { runs: [] };
  }
  const row = { date: yIso, scored_at: new Date().toISOString(), stations: 0, mae_lead0: null };
  const pairs = [];
  for (const id of stationIds.slice(0, 40)) {
    if (!tbl[id] || !obs.stations[id]) continue;
    const o = obs.stations[id].snowfall_cm;
    if (o == null) continue;
    const lat = tbl[id].lat[0] + tbl[id].lat[1] / 60;
    const lon = tbl[id].lon[0] + tbl[id].lon[1] / 60;
    const elev = tbl[id].alt;
    const u = `https://previous-runs-api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lon.toFixed(4)}&elevation=${elev}&hourly=snowfall_previous_day1&start_date=${yIso}&end_date=${yIso}&timezone=Asia%2FTokyo`;
    const j = await (await fetch(u)).json();
    if (!j.hourly?.snowfall_previous_day1) continue;
    const fc = j.hourly.snowfall_previous_day1.reduce((s, v) => s + (v || 0), 0);
    pairs.push({ o, fc });
  }
  if (pairs.length) {
    row.stations = pairs.length;
    row.mae_lead0 =
      Math.round((pairs.reduce((s, p) => s + Math.abs(p.fc - p.o), 0) / pairs.length) * 100) / 100;
  }
  prev.runs = (prev.runs || []).filter((r) => r.date !== yIso);
  prev.runs.push(row);
  fs.writeFileSync(outPath, JSON.stringify(prev, null, 2) + "\n", "utf8");
  console.error("Wrote", outPath, row);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});