#!/usr/bin/env node
/**
 * アメダス前日合計 vs ローカル weather.json 日別予報からレンジ係数を推定し
 * data/snow-forecast-calibration.json を更新する（フェーズ2.4）。
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const weatherPath = path.join(root, "data", "weather.json");
const linksPath = path.join(root, "data", "amedas-snow-links.json");
const dailyDir = path.join(root, "data", "amedas-snow-daily");
const outPath = path.join(root, "data", "snow-forecast-calibration.json");
const metaPath = path.join(root, "data", "resort-snow-metadata.json");

function loadJson(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return fallback;
  }
}

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const i = (sorted.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
}

function main() {
  const weather = loadJson(weatherPath, {});
  const links = loadJson(linksPath, {}).links || {};
  const metaDoc = loadJson(metaPath, {});
  const metaMap = metaDoc.resorts || metaDoc;

  const yIso = new Date(Date.now() + 9 * 3600000 - 86400000).toISOString().slice(0, 10);
  const month = yIso.slice(0, 7);
  const days = loadJson(path.join(dailyDir, `${month}.json`), {}).days || {};
  const obsDay = days[yIso];
  if (!obsDay) {
    console.error("No AMeDAS daily for", yIso);
    process.exit(1);
  }

  const ratios = [];
  for (const [rid, link] of Object.entries(links)) {
    if (!link?.usable || !link.station_id) continue;
    const st = obsDay.stations?.[String(link.station_id)];
    const obs = st?.snowfall_cm;
    if (obs == null || obs < 0) continue;
    const daily = weather[rid];
    if (!daily?.snowfall_sum) continue;
    const idx = daily.snowfall_sum.length > 7 ? 1 : 0;
    let fc = daily.snowfall_sum[idx] || 0;
    const m = metaMap[rid];
    const repr = m?.snow_repr_elev_m;
    if (repr != null && link.station_elev_m != null) {
      const dElev = repr - link.station_elev_m;
      const f = Math.max(1, Math.min(1.8, 1 + dElev * 0.00025));
      fc *= f;
    }
    if (fc < 0.3) continue;
    ratios.push(obs / fc);
  }

  let cal = loadJson(outPath, { meta: {}, lead_0_1: {}, lead_2: {}, lead_3plus: {} });
  if (ratios.length >= 10) {
    const sorted = [...ratios].sort((a, b) => a - b);
    const loF = Math.max(0.2, Math.round(percentile(sorted, 0.1) * 100) / 100);
    const hiF = Math.min(3, Math.round(percentile(sorted, 0.9) * 100) / 100);
    cal.lead_0_1 = { low_factor: loF, high_factor: Math.max(loF + 0.2, hiF) };
    cal.meta = Object.assign({}, cal.meta, {
      calibrated_at: new Date().toISOString(),
      sample_date: yIso,
      pairs: ratios.length,
      target_coverage: 0.8,
    });
    console.error("Calibrated from", ratios.length, "pairs", cal.lead_0_1);
  } else {
    console.error("Too few pairs", ratios.length, "- keeping existing factors");
  }

  fs.writeFileSync(outPath, JSON.stringify(cal, null, 2) + "\n", "utf8");
  console.error("Wrote", outPath);
}

main();