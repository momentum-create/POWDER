/**
 * 全ゲレンデの天気を Open-Meteo から取得し、data/weather.json に保存する。
 * GitHub Actions から 1 時間ごとに実行する想定。
 *
 * Performance notes:
 * - fetch ごとに AbortController で per-request タイムアウトを設定し、応答が遅い API でハングしないようにする。
 * - 軽い並列度 (CONCURRENCY) で実行することで 460 件規模を実時間 10 分以内に収める。
 */
const fs = require("fs");
const path = require("path");

const htmlPath = path.join(__dirname, "..", "index.html");
const { extractResortsFromHtml } = require("./lib/extract-resorts.js");
const outPath = path.join(__dirname, "..", "data", "weather.json");
const daySlotsPath = path.join(__dirname, "..", "data", "day-slots.json");
const snowMetaPath = path.join(__dirname, "..", "data", "resort-snow-metadata.json");
const {
  resortsMapFromMetadataDoc,
  snowLat,
  snowLng,
  snowReprElevM: snowReprElevMFromMeta,
} = require("./lib/resort-snow-metadata.js");
const { compactWeatherCache } = require("./lib/weather-cache-compact.js");

// 1 リクエストあたりの最大待機 (ms)。これを超えたら諦めて次に進む。
const FETCH_TIMEOUT_MS = 8000;
// 同時並列度。Open-Meteo 無料枠の許容内 (実測 ~600 req/min) で安全圏。
const CONCURRENCY = 8;
const MAX_FETCH_RETRIES = 2;
const RETRY_DELAY_MS = 400;

function processApiResponse(data) {
  const daily = data.daily || null;
  if (!daily) return null;
  if (data.hourly?.wind_speed_850hPa) {
    const h = data.hourly.wind_speed_850hPa;
    const hDir = data.hourly.wind_direction_850hPa || [];
    daily.wind_speed_850hPa_max = [];
    daily.wind_dir_850hPa = [];
    for (let d = 0; d < 7; d++) {
      const slice = h.slice(d * 24, (d + 1) * 24).filter((v) => v != null);
      daily.wind_speed_850hPa_max.push(slice.length ? Math.max(...slice) : null);
      const dSlice = hDir.slice(d * 24, (d + 1) * 24).filter((v) => v != null);
      daily.wind_dir_850hPa.push(dSlice.length ? dSlice[Math.floor(dSlice.length / 2)] : null);
    }
  }
  if (data.hourly?.time) daily.hourly_time = data.hourly.time;
  if (data.hourly?.wind_speed_10m) daily.hourly_wind_speed_10m = data.hourly.wind_speed_10m;
  if (data.hourly?.wind_gusts_10m) daily.hourly_wind_gusts_10m = data.hourly.wind_gusts_10m;
  if (data.hourly?.snowfall) daily.hourly_snowfall = data.hourly.snowfall;
  if (data.hourly?.rain) daily.hourly_rain = data.hourly.rain;
  if (data.hourly?.temperature_2m) daily.hourly_temp_2m = data.hourly.temperature_2m;
  if (data.hourly?.snow_depth) daily.hourly_snow_depth = data.hourly.snow_depth;

  const ws10 = data.hourly?.wind_speed_10m;
  const gust10 = data.hourly?.wind_gusts_10m;
  if (Array.isArray(ws10) && ws10.length >= 48) {
    const bandRanges = [
      [0, 5],
      [5, 10],
      [10, 15],
      [15, 20],
      [20, 24],
    ];
    /** wind_bands[0]=target day offset 0 (today), [1]=offset 1 (tomorrow); each day has 5 bands (0–5,6–10,… h). */
    daily.wind_bands = [];
    for (let day = 0; day < 2; day++) {
      const base = day * 24;
      const dayBands = bandRanges.map(([from, to]) => {
        let maxWs = null;
        let maxGust = null;
        for (let h = base + from; h < base + to && h < ws10.length; h++) {
          const w = ws10[h];
          const g = gust10?.[h];
          if (w != null) maxWs = maxWs == null ? w : Math.max(maxWs, w);
          if (g != null) maxGust = maxGust == null ? g : Math.max(maxGust, g);
        }
        return {
          wind_speed_10m_max: maxWs != null ? Math.round(maxWs * 10) / 10 : null,
          wind_gusts_10m_max: maxGust != null ? Math.round(maxGust * 10) / 10 : null,
        };
      });
      daily.wind_bands.push(dayBands);
    }
  }

  return daily;
}

function loadSnowMetadataMap() {
  try {
    const doc = JSON.parse(fs.readFileSync(snowMetaPath, "utf8"));
    return resortsMapFromMetadataDoc(doc);
  } catch (_) {
    return {};
  }
}

function buildUrl(r, metaById) {
  const elevM = snowReprElevMFromMeta(r, metaById);
  const elev = elevM != null ? `&elevation=${elevM}` : "";
  const lat = snowLat(r, metaById);
  const lng = snowLng(r, metaById);
  return (
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}` +
    elev +
    `&daily=snowfall_sum,wind_speed_10m_max,wind_direction_10m_dominant,wind_gusts_10m_max,temperature_2m_min,temperature_2m_max,precipitation_hours` +
    `&hourly=wind_speed_10m,wind_gusts_10m,wind_speed_850hPa,wind_direction_850hPa,snowfall,rain,temperature_2m,snow_depth` +
    `&forecast_days=7&timezone=Asia%2FTokyo`
  );
}

function loadPreviousCache() {
  try {
    return JSON.parse(fs.readFileSync(outPath, "utf8"));
  } catch (_) {
    return {};
  }
}

function loadPreviousDaySlots() {
  try {
    return JSON.parse(fs.readFileSync(daySlotsPath, "utf8"));
  } catch (_) {
    return null;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchOne(r, metaById, attempt = 1) {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(buildUrl(r, metaById), { signal: ac.signal });
    if (!res.ok) {
      console.error(
        `fetch fail resort=${r.id} status=${res.status} attempt=${attempt}`,
      );
      if (attempt < MAX_FETCH_RETRIES) {
        await sleep(RETRY_DELAY_MS * attempt);
        return fetchOne(r, metaById, attempt + 1);
      }
      return null;
    }
    const data = await res.json();
    if (data?.error) {
      console.error(
        `fetch fail resort=${r.id} api=${data.reason || data.error} attempt=${attempt}`,
      );
      if (attempt < MAX_FETCH_RETRIES) {
        await sleep(RETRY_DELAY_MS * attempt);
        return fetchOne(r, metaById, attempt + 1);
      }
      return null;
    }
    return processApiResponse(data);
  } catch (err) {
    console.error(
      `fetch fail resort=${r.id} err=${err?.name || err} attempt=${attempt}`,
    );
    if (attempt < MAX_FETCH_RETRIES) {
      await sleep(RETRY_DELAY_MS * attempt);
      return fetchOne(r, metaById, attempt + 1);
    }
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function runPool(resorts, metaById) {
  const cache = {};
  let nextIdx = 0;
  let completed = 0;

  async function worker() {
    while (true) {
      const i = nextIdx++;
      if (i >= resorts.length) return;
      const r = resorts[i];
      const daily = await fetchOne(r, metaById);
      if (daily) daily.fetched_at = new Date().toISOString();
      cache[r.id] = daily;
      completed++;
      if (completed % 50 === 0 || completed === resorts.length) {
        console.error(`Progress: ${completed}/${resorts.length}`);
      }
    }
  }

  const workers = Array.from({ length: Math.min(CONCURRENCY, resorts.length) }, () => worker());
  await Promise.all(workers);
  return cache;
}

async function main() {
  const html = fs.readFileSync(htmlPath, "utf8");
  const resorts = extractResortsFromHtml(html);
  if (!fs.existsSync(path.dirname(outPath))) fs.mkdirSync(path.dirname(outPath), { recursive: true });

  const metaById = loadSnowMetadataMap();
  const metaCount = Object.keys(metaById).length;
  if (metaCount > 0) {
    console.error("Using resort-snow-metadata for elevation:", metaCount, "entries");
  }
  const previous = loadPreviousCache();
  const startedAt = Date.now();
  const cache = await runPool(resorts, metaById);
  let keptPrevious = 0;
  for (const r of resorts) {
    if (!cache[r.id] && previous[r.id]) {
      cache[r.id] = previous[r.id];
      keptPrevious++;
    }
  }
  const elapsedSec = Math.round((Date.now() - startedAt) / 1000);

  const compacted = compactWeatherCache(cache);
  fs.writeFileSync(outPath, JSON.stringify(compacted), "utf8");
  try {
    const TargetDay = require("./lib/target-day.js");
    const { buildDoc } = require("./lib/day-period-slots.js");
    const previousSlots = loadPreviousDaySlots();
    const slotsDoc = buildDoc(
      compacted,
      TargetDay.jstDayStartMs(Date.now()),
      previousSlots,
    );
    fs.writeFileSync(daySlotsPath, JSON.stringify(slotsDoc), "utf8");
    const kb = Math.round(fs.statSync(daySlotsPath).size / 1024);
    console.error("Wrote", daySlotsPath, `(${kb} KB)`);
    if (kb > 300) console.error("WARN: day-slots.json exceeds 300KB");
  } catch (e) {
    console.error("WARN: day-slots build failed", e);
  }
  const ok = Object.values(cache).filter((v) => v).length;
  const fresh = ok - keptPrevious;
  console.error(
    "Wrote",
    outPath,
    ok,
    "/",
    resorts.length,
    "resorts in",
    elapsedSec,
    "s",
    "(fresh",
    fresh,
    "kept_previous",
    keptPrevious + ")",
  );
  if (ok < resorts.length) {
    console.error("WARN: incomplete weather cache", ok, "of", resorts.length);
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
