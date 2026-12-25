/**
 * スキー日 offset ごとに 4 区分（今夜15–24, 朝0–8, 午前8–12, 午後12–17）を集計。
 */
const OvernightMorningSnow = require("./overnight-morning-snow.js");
const WindBandsDisplay = require("./wind-bands-display.js");

const HOUR_MS = 3600000;
const DAY_MS = 86400000;
/** Open-Meteo default wind_speed_10m is km/h; slot fields are m/s. */
function kmhToMs(kmh) {
  if (kmh == null || !isFinite(kmh)) return null;
  return Math.round((Number(kmh) / 3.6) * 10) / 10;
}

function skiDayMs(baseTodayMs, dayOffset) {
  return baseTodayMs + dayOffset * DAY_MS;
}

function jstDateIsoFromBase(baseTodayMs) {
  return new Date(baseTodayMs + 9 * HOUR_MS).toISOString().slice(0, 10);
}

/** 前回 day-slots から offset0「昨夜」(前日15–24) を復元 */
function carriedTonightFromPrevious(previousDoc, baseTodayMs, resortId) {
  if (!previousDoc || !previousDoc.meta || !previousDoc.resorts) return null;
  const prevBase = previousDoc.meta.base_jst;
  const todayBase = jstDateIsoFromBase(baseTodayMs);
  const yesterdayBase = jstDateIsoFromBase(baseTodayMs - DAY_MS);
  const prevResort = previousDoc.resorts[String(resortId)];
  if (!prevResort) return null;
  let packed = null;
  if (prevBase === yesterdayBase) {
    packed = prevResort["1"] && prevResort["1"].t;
  } else if (prevBase === todayBase) {
    packed = prevResort["0"] && prevResort["0"].t;
  } else {
    return null;
  }
  return unpackSlot(packed);
}

function applyOffset0Carryover(full, carriedTonight) {
  if (!full) return;
  if (carriedTonight) full.tonight = carriedTonight;
  else full.tonight = null;
  const dawnSnow =
    full.dawn && full.dawn.snow_cm != null ? Number(full.dawn.snow_cm) : 0;
  const lastNightSnow =
    carriedTonight && carriedTonight.snow_cm != null
      ? Number(carriedTonight.snow_cm)
      : 0;
  const totalNight = Math.round((lastNightSnow + dawnSnow) * 10) / 10;
  if (carriedTonight || full.dawn || full.night_total) {
    full.night_total = {
      snow_cm: totalNight,
      hours: full.night_total && full.night_total.hours,
    };
  }
}

function bandIndexForHour(h) {
  if (h < 5) return 0;
  if (h < 10) return 1;
  if (h < 15) return 2;
  if (h < 20) return 3;
  return 4;
}

/** JST 0–24 の帯から、指定時刻範囲にかかる 10m 最大風（m/s）。毎時列が無いときのフォールバック。 */
function windMaxMsFromBands(daily, dayOffset, fromH, toHExcl) {
  if (!daily || !Array.isArray(daily.wind_bands)) return null;
  let max = null;
  for (let h = fromH; h < toHExcl; h++) {
    if (h < 0 || h > 23) continue;
    const band = WindBandsDisplay.bandAt(daily, dayOffset, bandIndexForHour(h));
    const w = band && band.wind_speed_10m_max;
    if (w != null && isFinite(w)) max = max == null ? w : Math.max(max, w);
  }
  return kmhToMs(max);
}

function applyWindFallback(slot, daily, dayOffset, fromH, toHExcl) {
  if (!slot || slot.wind_max_ms != null) return;
  const w = windMaxMsFromBands(daily, dayOffset, fromH, toHExcl);
  if (w != null) slot.wind_max_ms = w;
}

function sliceHourly(daily, startMs, endMs, sharedHourlyTime) {
  const times = OvernightMorningSnow.resolveHourlyTimes(daily, sharedHourlyTime);
  if (!times) return null;
  const snow = daily.hourly_snowfall || [];
  const rain = daily.hourly_rain || [];
  const temp = daily.hourly_temp_2m || [];
  const wind = daily.hourly_wind_speed_10m || [];
  let snowSum = 0;
  let rainSum = 0;
  let tempMin = null;
  let windMax = null;
  let n = 0;
  for (let i = 0; i < times.length; i++) {
    const t = Date.parse(times[i]);
    if (!Number.isFinite(t) || t < startMs || t >= endMs) continue;
    n++;
    if (snow[i] != null && isFinite(snow[i])) snowSum += Number(snow[i]);
    if (rain[i] != null && isFinite(rain[i])) rainSum += Number(rain[i]);
    if (temp[i] != null && isFinite(temp[i])) tempMin = tempMin == null ? temp[i] : Math.min(tempMin, temp[i]);
    if (wind[i] != null && isFinite(wind[i])) windMax = windMax == null ? wind[i] : Math.max(windMax, wind[i]);
  }
  if (n === 0) return null;
  return {
    snow_cm: Math.round(snowSum * 10) / 10,
    rain_mm: Math.round(rainSum * 100) / 100,
    temp_min_c: tempMin != null ? Math.round(tempMin * 10) / 10 : null,
    wind_max_ms: kmhToMs(windMax),
    hours: n,
  };
}

function enrichSlotWinds(slots, daily, dayOffset) {
  if (!slots) return;
  applyWindFallback(slots.dawn, daily, dayOffset, 0, 8);
  applyWindFallback(slots.am, daily, dayOffset, 8, 12);
  applyWindFallback(slots.pm, daily, dayOffset, 12, 17);
  if (slots.tonight) {
    applyWindFallback(slots.tonight, daily, dayOffset, 15, 24);
    if (slots.tonight.wind_max_ms == null && dayOffset === 0) {
      const w = windMaxMsFromBands(daily, 0, 15, 24);
      if (w != null) slots.tonight.wind_max_ms = w;
    }
  }
}

function buildForResortDay(daily, dayOffset, baseTodayMs, sharedHourlyTime) {
  const ski = skiDayMs(baseTodayMs, dayOffset);
  const ow = OvernightMorningSnow.windowMsForDayOffset(baseTodayMs, dayOffset);
  const out = {
    night_total: (() => {
      const s = sliceHourly(daily, ow.start, ow.end, sharedHourlyTime);
      return s ? { snow_cm: s.snow_cm, hours: s.hours } : null;
    })(),
    tonight: sliceHourly(daily, ow.start, ski, sharedHourlyTime),
    dawn: sliceHourly(daily, ski, ski + 8 * HOUR_MS, sharedHourlyTime),
    am: sliceHourly(daily, ski + 8 * HOUR_MS, ski + 12 * HOUR_MS, sharedHourlyTime),
    pm: sliceHourly(daily, ski + 12 * HOUR_MS, ski + 17 * HOUR_MS, sharedHourlyTime),
  };
  enrichSlotWinds(out, daily, dayOffset);
  return out;
}

function packSlot(s) {
  if (!s) return null;
  return [s.snow_cm, s.rain_mm, s.temp_min_c, s.wind_max_ms];
}

function unpackSlot(arr) {
  if (!Array.isArray(arr)) return null;
  return {
    snow_cm: arr[0] != null ? arr[0] : null,
    rain_mm: arr[1] != null ? arr[1] : null,
    temp_min_c: arr[2] != null ? arr[2] : null,
    wind_max_ms: arr[3] != null ? arr[3] : null,
  };
}

function packDay(full) {
  if (!full) return null;
  const out = {};
  if (full.night_total && full.night_total.snow_cm != null) out.n = full.night_total.snow_cm;
  const t = packSlot(full.tonight);
  const d = packSlot(full.dawn);
  const a = packSlot(full.am);
  const p = packSlot(full.pm);
  if (t) out.t = t;
  if (d) out.d = d;
  if (a) out.a = a;
  if (p) out.p = p;
  return Object.keys(out).length ? out : null;
}

/** コンパクト JSON → UI 用の形 */
function expandDay(packed) {
  if (!packed) return null;
  if (packed.night_total || packed.tonight) return packed;
  return {
    night_total: packed.n != null ? { snow_cm: packed.n } : null,
    tonight: unpackSlot(packed.t),
    dawn: unpackSlot(packed.d),
    am: unpackSlot(packed.a),
    pm: unpackSlot(packed.p),
  };
}

function buildDoc(weatherDoc, baseTodayMs, previousDoc) {
  const shared = weatherDoc._hourly_time || null;
  const resorts = {};
  for (const key of Object.keys(weatherDoc)) {
    if (!/^\d+$/.test(key)) continue;
    const daily = weatherDoc[key];
    if (!daily || typeof daily !== "object") continue;
    const days = {};
    for (let d = 0; d <= 1; d++) {
      const full = buildForResortDay(daily, d, baseTodayMs, shared);
      if (d === 0) {
        const carried = carriedTonightFromPrevious(previousDoc, baseTodayMs, key);
        applyOffset0Carryover(full, carried);
        if (full.tonight) enrichSlotWinds(full, daily, 0);
      }
      const packed = packDay(full);
      if (packed) days[String(d)] = packed;
    }
    if (Object.keys(days).length) resorts[key] = days;
  }
  return {
    meta: {
      generated_at: new Date().toISOString(),
      base_jst: jstDateIsoFromBase(baseTodayMs),
      carry_prev_base: previousDoc?.meta?.base_jst ?? null,
      v: 1,
    },
    resorts,
  };
}

module.exports = {
  buildForResortDay,
  buildDoc,
  sliceHourly,
  packDay,
  expandDay,
  unpackSlot,
  windMaxMsFromBands,
  enrichSlotWinds,
  carriedTonightFromPrevious,
  applyOffset0Carryover,
  jstDateIsoFromBase,
};