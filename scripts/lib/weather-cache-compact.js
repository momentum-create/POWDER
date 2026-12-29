/**
 * Phase 2.6: shrink static weather.json before write (card re-inject safe).
 * - snow_depth: first hour only as snow_depth_now_m
 * - quantize hourly arrays; hoist shared hourly_time to _hourly_time
 * - hoist shared daily time to _daily_time
 * - drop hourly 10m wind arrays when wind_bands exist (slots/UI use bands; saves ~30% file size)
 */
const MAX_HOURLY_LEN = 7 * 24;
const HOURLY_PARALLEL_KEYS = [
  "hourly_snowfall",
  "hourly_rain",
  "hourly_temp_2m",
  "hourly_wind_speed_10m",
  "hourly_wind_gusts_10m",
  "hourly_precip_prob",
  "hourly_time",
];

function isResortCacheKey(key) {
  return /^\d+$/.test(String(key));
}

function quantize(v, dec) {
  if (v == null) return null;
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const m = 10 ** dec;
  return Math.round(n * m) / m;
}

function quantizeArray(arr, dec) {
  if (!Array.isArray(arr)) return arr;
  return arr.map((v) => quantize(v, dec));
}

function compactResortDaily(daily) {
  if (!daily || typeof daily !== "object") return daily;
  const out = Object.assign({}, daily);

  if (Array.isArray(out.hourly_snow_depth) && out.hourly_snow_depth.length) {
    const first = out.hourly_snow_depth[0];
    if (first != null) out.snow_depth_now_m = quantize(first, 3);
    delete out.hourly_snow_depth;
  }

  if (Array.isArray(out.hourly_snowfall)) {
    out.hourly_snowfall = quantizeArray(out.hourly_snowfall, 2);
  }
  if (Array.isArray(out.hourly_rain)) {
    out.hourly_rain = quantizeArray(out.hourly_rain, 2);
  }
  if (Array.isArray(out.hourly_temp_2m)) {
    out.hourly_temp_2m = quantizeArray(out.hourly_temp_2m, 1);
  }
  if (Array.isArray(out.hourly_wind_speed_10m)) {
    out.hourly_wind_speed_10m = quantizeArray(out.hourly_wind_speed_10m, 1);
  }
  if (Array.isArray(out.hourly_wind_gusts_10m)) {
    out.hourly_wind_gusts_10m = quantizeArray(out.hourly_wind_gusts_10m, 1);
  }
  if (Array.isArray(out.hourly_precip_prob)) {
    out.hourly_precip_prob = out.hourly_precip_prob.map((v) => {
      if (v == null) return null;
      const n = Number(v);
      return Number.isFinite(n) ? Math.round(n) : null;
    });
  }

  let minLen = Infinity;
  for (const k of HOURLY_PARALLEL_KEYS) {
    if (Array.isArray(out[k])) minLen = Math.min(minLen, out[k].length);
  }
  if (Number.isFinite(minLen) && minLen > 0) {
    const cap = Math.min(minLen, MAX_HOURLY_LEN);
    for (const k of HOURLY_PARALLEL_KEYS) {
      if (Array.isArray(out[k]) && out[k].length > cap) out[k] = out[k].slice(0, cap);
    }
  }

  if (Array.isArray(out.wind_bands) && out.wind_bands.length > 0) {
    delete out.hourly_wind_speed_10m;
    delete out.hourly_wind_gusts_10m;
  }

  return out;
}

function attachIfMissing(entry, field, shared) {
  if (!entry || typeof entry !== "object") return entry;
  if (!shared || entry[field]) return entry;
  return Object.assign({}, entry, { [field]: shared });
}

function hoistSharedArray(out, field, metaKey) {
  const serialized = [];
  for (const key of Object.keys(out)) {
    if (Array.isArray(out[key]?.[field])) {
      serialized.push(JSON.stringify(out[key][field]));
    }
  }
  const canHoist =
    serialized.length > 0 && serialized.every((t) => t === serialized[0]);
  if (!canHoist) return false;
  const shared = JSON.parse(serialized[0]);
  for (const key of Object.keys(out)) {
    if (out[key] && out[key][field]) delete out[key][field];
  }
  out[metaKey] = shared;
  return true;
}

function compactWeatherCache(cache) {
  if (!cache || typeof cache !== "object") return cache;
  const sharedHourlyIn = Array.isArray(cache._hourly_time) ? cache._hourly_time : null;
  const sharedDailyIn = Array.isArray(cache._daily_time) ? cache._daily_time : null;
  const out = {};

  for (const key of Object.keys(cache)) {
    if (!isResortCacheKey(key)) continue;
    let src = cache[key];
    src = attachIfMissing(src, "hourly_time", sharedHourlyIn);
    src = attachIfMissing(src, "time", sharedDailyIn);
    out[key] = compactResortDaily(src);
  }

  const hoistedHourly = hoistSharedArray(out, "hourly_time", "_hourly_time");
  hoistSharedArray(out, "time", "_daily_time");
  if (hoistedHourly) out._v = 1;

  return out;
}

/** Attach hoisted hourly_time when seeding browser cache (read-only doc). */
function attachSharedHourlyTime(entry, sharedTime) {
  return attachIfMissing(entry, "hourly_time", sharedTime);
}

/** Attach hoisted daily time when seeding browser cache (read-only doc). */
function attachSharedDailyTime(entry, sharedTime) {
  return attachIfMissing(entry, "time", sharedTime);
}

function countResortEntries(doc) {
  let n = 0;
  for (const key of Object.keys(doc || {})) {
    if (isResortCacheKey(key) && doc[key]) n++;
  }
  return n;
}

function getModelSnowDepthM(daily) {
  if (!daily) return null;
  if (daily.snow_depth_now_m != null) {
    const n = Number(daily.snow_depth_now_m);
    return Number.isFinite(n) ? n : null;
  }
  const h = daily.hourly_snow_depth;
  if (Array.isArray(h) && h[0] != null) {
    const n = Number(h[0]);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

const api = {
  MAX_HOURLY_LEN,
  isResortCacheKey,
  compactResortDaily,
  compactWeatherCache,
  attachSharedHourlyTime,
  attachSharedDailyTime,
  countResortEntries,
  getModelSnowDepthM,
};

if (typeof module === "object" && module.exports) {
  module.exports = api;
} else {
  const root = typeof self !== "undefined" ? self : this;
  root.WeatherCacheCompact = api;
}