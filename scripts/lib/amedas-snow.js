/**
 * 気象庁ホームページ（アメダス）の積雪値を、画面に出す前の共通処理に分ける。
 * 公式 API ではない。値は [値, 品質] で、品質 0 だけを有効値にする。
 * 0cm と欠測（null）は別物。品質 5 は休止、6 は欠測。品質 1 は suspect に分離する。
 */
const fs = require("fs");
const path = require("path");

const SOURCE = "気象庁ホームページ(アメダス)";
const SOURCE_NOTE =
  "気象庁ホームページのアメダスデータを取得し、品質判定した加工データ。公式APIではない。品質0だけを有効値とし、0cm と欠測は区別する。品質1の生値は *_suspect に分け、有効値には入れない。";

const URLS = {
  latestTime: "https://www.jma.go.jp/bosai/amedas/data/latest_time.txt",
  map: "https://www.jma.go.jp/bosai/amedas/data/map/{stamp}.json",
  table: "https://www.jma.go.jp/bosai/amedas/const/amedastable.json",
};

const USER_AGENT = "Japowsearch/1.0 (amedas-snow; +https://japowsearch.com)";
const ELEMENTS = [
  "snow",
  "snow1h",
  "snow6h",
  "snow12h",
  "snow24h",
  "temp",
  "precipitation1h",
  "precipitation24h",
];
const MAX_USABLE_KM = 40;

function dmsToDeg(pair) {
  if (!Array.isArray(pair) || pair.length < 2) return null;
  const deg = Number(pair[0]);
  const min = Number(pair[1]);
  if (!Number.isFinite(deg) || !Number.isFinite(min)) return null;
  const sign = deg < 0 ? -1 : 1;
  return deg + sign * (min / 60);
}

function isSnowStation(elems) {
  return typeof elems === "string" && elems.length >= 6 && elems[5] === "1";
}

/**
 * @returns {{ value: number|null, quality: number|null, suspect: number|null }}
 */
function normalizeReading(pair) {
  if (pair == null) return { value: null, quality: null, suspect: null };
  if (!Array.isArray(pair) || pair.length < 2) {
    return { value: null, quality: null, suspect: null };
  }
  const raw = pair[0];
  const quality = pair[1] == null || pair[1] === "" ? null : Number(pair[1]);
  const q = Number.isFinite(quality) ? quality : null;
  const numeric = typeof raw === "number" && Number.isFinite(raw) ? raw : null;
  if (q === 0 && numeric != null) return { value: numeric, quality: 0, suspect: null };
  if (q === 1 && numeric != null) return { value: null, quality: 1, suspect: numeric };
  return { value: null, quality: q, suspect: null };
}

function readingFields(row) {
  const out = {};
  const src = row && typeof row === "object" ? row : {};
  for (const el of ELEMENTS) {
    const n = normalizeReading(src[el]);
    out[el] = n.value;
    out[el + "_q"] = n.quality;
    if (n.suspect != null) out[el + "_suspect"] = n.suspect;
  }
  return out;
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function formatJst(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const g = (type) => parts.find((p) => p.type === type).value;
  return `${g("year")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}:${g("second")}+09:00`;
}

function parseLatestTime(text) {
  const s = String(text).replace(/^\uFEFF/, "").trim();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?\+09:00$/);
  if (!m) {
    throw new Error(`latest_time.txt の形式が想定外です: ${JSON.stringify(s.slice(0, 80))}`);
  }
  return {
    latestTime: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+09:00`,
    observedAt: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:00:00+09:00`,
    stamp: `${m[1]}${m[2]}${m[3]}${m[4]}0000`,
  };
}

function shiftHour(observedAt, deltaHours) {
  const m = String(observedAt).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})/);
  if (!m) throw new Error(`observed_at が不正です: ${observedAt}`);
  const utc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]));
  const d = new Date(utc + deltaHours * 3600000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:00:00+09:00`;
}

function stampOf(observedAt) {
  const m = String(observedAt).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})/);
  if (!m) throw new Error(`observed_at が不正です: ${observedAt}`);
  return `${m[1]}${m[2]}${m[3]}${m[4]}0000`;
}

function snapshotRelPath(observedAt) {
  const m = String(observedAt).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})/);
  if (!m) throw new Error(`observed_at が不正です: ${observedAt}`);
  return path.join("snapshots", m[1], m[2], `${m[1]}${m[2]}${m[3]}T${m[4]}.json`);
}

/**
 * 気象庁「1時間ごとの値」の日付に合わせる。
 * 0時の観測は前日の24時として前日に入れる（翌日0時は当日の24時）。
 */
function statisticalSlot(observedAt) {
  const m = String(observedAt).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2})/);
  if (!m) throw new Error(`observed_at が不正です: ${observedAt}`);
  const hour = Number(m[4]);
  if (hour === 0) {
    const prev = shiftHour(observedAt, -1);
    const pm = prev.match(/^(\d{4}-\d{2}-\d{2})/);
    return { date: pm[1], hour: 24 };
  }
  return { date: `${m[1]}-${m[2]}-${m[3]}`, hour };
}

function snowStationsFromTable(table) {
  if (!table || typeof table !== "object" || Array.isArray(table)) {
    throw new Error("amedastable.json がオブジェクトではありません");
  }
  const stations = [];
  for (const [id, row] of Object.entries(table)) {
    if (!row || !isSnowStation(row.elems)) continue;
    const lat = dmsToDeg(row.lat);
    const lng = dmsToDeg(row.lon);
    const alt = Number(row.alt);
    stations.push({
      id: String(id),
      name: row.kjName || String(id),
      name_en: typeof row.enName === "string" && row.enName.trim() ? row.enName.trim() : null,
      lat,
      lng,
      alt_m: Number.isFinite(alt) ? alt : null,
    });
  }
  stations.sort((a, b) => a.id.localeCompare(b.id, "en"));
  return stations;
}

function baseMeta(extra) {
  return {
    source: SOURCE,
    source_urls: {
      latest_time: URLS.latestTime,
      map: URLS.map,
      table: URLS.table,
    },
    note: SOURCE_NOTE,
    ...extra,
  };
}

function buildSnapshot({ table, map, observedAt, latestTime, generatedAt, mapUrl }) {
  const stations = snowStationsFromTable(table);
  if (stations.length === 0) throw new Error("積雪観測所が0件です。elems の解釈を確認してください");
  const mapObj = map && typeof map === "object" ? map : {};
  const outStations = {};
  let active = 0;
  let suspended = 0;
  let missing = 0;
  for (const st of stations) {
    const fields = readingFields(mapObj[st.id]);
    if (fields.snow_q === 0) active += 1;
    else if (fields.snow_q === 5) suspended += 1;
    else missing += 1;
    outStations[st.id] = { name: st.name, ...fields };
  }
  const status = active > 0 ? "ok" : suspended > 0 ? "suspended" : "no_data";
  return {
    meta: baseMeta({
      map_url: mapUrl || URLS.map.replace("{stamp}", stampOf(observedAt)),
      generated_at: generatedAt,
      observed_at: observedAt,
      latest_time: latestTime || null,
      quality_policy: "有効値は品質0のみ。品質1は *_suspect。品質5は休止、6は欠測、それ以外と null は無効。",
    }),
    generated_at: generatedAt,
    observed_at: observedAt,
    latest_time: latestTime || null,
    status,
    active_station_count: active,
    suspended_station_count: suspended,
    missing_station_count: missing,
    snow_station_count: stations.length,
    stations: outStations,
  };
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function blankHours() {
  return "0".repeat(24);
}

function hourBit(hours, hour) {
  return hours[hour - 1] === "1";
}

function setHourBit(hours, hour) {
  const i = hour - 1;
  return hours.slice(0, i) + "1" + hours.slice(i + 1);
}

function emptyAggregate() {
  return {
    snow_max_cm: null,
    snowfall_cm: null,
    temp_min_c: null,
    temp_max_c: null,
    hours: blankHours(),
  };
}

function foldValues(agg, values) {
  const next = {
    snow_max_cm: agg.snow_max_cm,
    snowfall_cm: agg.snowfall_cm,
    temp_min_c: agg.temp_min_c,
    temp_max_c: agg.temp_max_c,
    hours: agg.hours,
  };
  if (values.snow != null) {
    next.snow_max_cm = next.snow_max_cm == null ? values.snow : Math.max(next.snow_max_cm, values.snow);
  }
  if (values.snow1h != null) {
    const sum = (next.snowfall_cm == null ? 0 : next.snowfall_cm) + values.snow1h;
    next.snowfall_cm = round1(sum);
  }
  if (values.temp != null) {
    next.temp_min_c = next.temp_min_c == null ? values.temp : round1(Math.min(next.temp_min_c, values.temp));
    next.temp_max_c = next.temp_max_c == null ? values.temp : round1(Math.max(next.temp_max_c, values.temp));
  }
  return next;
}

function hasValidDailyValue(values) {
  return values.snow != null || values.snow1h != null || values.temp != null;
}

function valuesOfStation(st) {
  return {
    snow: st && st.snow != null ? st.snow : null,
    snow1h: st && st.snow1h != null ? st.snow1h : null,
    temp: st && st.temp != null ? st.temp : null,
  };
}

function emptyMonth(month, generatedAt) {
  return {
    meta: baseMeta({
      month,
      generated_at: generatedAt,
      aggregation:
        "統計日は気象庁の1時間値表に合わせ、当日1時から翌日0時まで。日降雪は snow1h（品質0）の合計、最深積雪は snow（品質0）の最大、気温は品質0の最低・最高。hours は1時〜24時の順で、1 はその時に有効値が1つ以上あったことを示す。同じ時の再取得は先に入った値を維持する。",
    }),
    days: {},
  };
}

function ensureDay(doc, date) {
  if (!doc.days[date]) doc.days[date] = { station_count: 0, stations: {} };
  return doc.days[date];
}

/**
 * 既存の日次要約へスナップショットを足す。同じ統計時が既にあれば加算しない。
 * 戻り値は新しいオブジェクト（入力は壊さない）。
 */
function mergeSnapshotFirstWins(monthDoc, snapshot, generatedAt) {
  const observedAt = snapshot.observed_at;
  const { date, hour } = statisticalSlot(observedAt);
  const month = date.slice(0, 7);
  const doc = monthDoc
    ? {
        meta: { ...monthDoc.meta },
        days: Object.fromEntries(
          Object.entries(monthDoc.days || {}).map(([d, day]) => [
            d,
            {
              station_count: day.station_count,
              stations: Object.fromEntries(
                Object.entries(day.stations || {}).map(([id, st]) => [id, { ...st }])
              ),
            },
          ])
        ),
      }
    : emptyMonth(month, generatedAt);
  doc.meta = {
    ...emptyMonth(month, generatedAt).meta,
    ...doc.meta,
    month,
    generated_at: generatedAt,
  };
  const day = ensureDay(doc, date);
  const stations = snapshot.stations || {};
  for (const id of Object.keys(stations).sort((a, b) => a.localeCompare(b, "en"))) {
    const values = valuesOfStation(stations[id]);
    if (!hasValidDailyValue(values)) continue;
    const cur = day.stations[id] ? { ...day.stations[id] } : emptyAggregate();
    if (!cur.hours || cur.hours.length !== 24) cur.hours = blankHours();
    if (hourBit(cur.hours, hour)) {
      day.stations[id] = cur;
      continue;
    }
    const folded = foldValues(cur, values);
    folded.hours = setHourBit(cur.hours, hour);
    day.stations[id] = folded;
  }
  day.station_count = Object.keys(day.stations).length;
  return doc;
}

function loadJsonIfExists(file) {
  if (!fs.existsSync(file)) return null;
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function writeJsonAtomic(file, data) {
  const dir = path.dirname(file);
  fs.mkdirSync(dir, { recursive: true });
  const body = JSON.stringify(data, null, 2) + "\n";
  const tmp = path.join(dir, `.${path.basename(file)}.${process.pid}.tmp`);
  fs.writeFileSync(tmp, body, "utf8");
  try {
    if (fs.existsSync(file)) fs.rmSync(file);
    fs.renameSync(tmp, file);
  } catch (err) {
    if (fs.existsSync(tmp)) fs.rmSync(tmp, { force: true });
    throw err;
  }
}

function monthFile(dailyDir, month) {
  return path.join(dailyDir, `${month}.json`);
}

function mergeSnapshotsIntoDaily(dailyDir, snapshots, generatedAt) {
  const months = new Map();
  const ordered = [...snapshots].sort((a, b) => String(a.observed_at).localeCompare(String(b.observed_at)));
  for (const snap of ordered) {
    const { date } = statisticalSlot(snap.observed_at);
    const month = date.slice(0, 7);
    if (!months.has(month)) {
      const existing = loadJsonIfExists(monthFile(dailyDir, month));
      months.set(month, existing);
    }
    const merged = mergeSnapshotFirstWins(months.get(month), snap, generatedAt);
    months.set(month, merged);
  }
  for (const [month, doc] of months) {
    const days = {};
    for (const date of Object.keys(doc.days).sort()) {
      const day = doc.days[date];
      const stations = {};
      for (const id of Object.keys(day.stations).sort((a, b) => a.localeCompare(b, "en"))) {
        stations[id] = day.stations[id];
      }
      days[date] = { station_count: Object.keys(stations).length, stations };
    }
    doc.days = days;
    writeJsonAtomic(monthFile(dailyDir, month), doc);
  }
  return [...months.keys()].sort();
}

function dateMinusDays(date, n) {
  const m = String(date).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) throw new Error(`日付が不正です: ${date}`);
  const t = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) - n * 86400000);
  return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

function countHours(hours) {
  return typeof hours === "string" ? (hours.match(/1/g) || []).length : 0;
}

/**
 * 画面が読む「当日と前日だけ」の小さな要約。月ファイルは月末に1MB を超えるので、
 * 画面には配らない。統計日は気象庁の1時間値表に合わせる（0時は前日の24時）。
 * hours_n は、その日に有効値のあった時間の数（最大24）。
 */
function buildRecentDoc({ dailyDir, observedAt, generatedAt, days = 2 }) {
  const slot = statisticalSlot(observedAt);
  const dates = [];
  for (let i = days - 1; i >= 0; i -= 1) dates.push(dateMinusDays(slot.date, i));
  const out = {};
  for (const date of dates) {
    const doc = loadJsonIfExists(monthFile(dailyDir, date.slice(0, 7)));
    const day = doc && doc.days ? doc.days[date] : null;
    if (!day || !day.stations) continue;
    const stations = {};
    for (const id of Object.keys(day.stations).sort((a, b) => a.localeCompare(b, "en"))) {
      const st = day.stations[id];
      stations[id] = {
        snow_max_cm: st.snow_max_cm,
        snowfall_cm: st.snowfall_cm,
        temp_min_c: st.temp_min_c,
        temp_max_c: st.temp_max_c,
        hours_n: countHours(st.hours),
      };
    }
    out[date] = { station_count: Object.keys(stations).length, stations };
  }
  return {
    meta: baseMeta({
      generated_at: generatedAt,
      observed_at: observedAt,
      aggregation:
        "data/amedas-snow-daily の当日と前日だけを抜き出した画面用の要約。統計日は気象庁の1時間値表に合わせ、1時から翌日0時まで。snowfall_cm は snow1h（品質0）の合計で、無効な時間は足さない。hours_n は有効値のあった時間数。",
    }),
    generated_at: generatedAt,
    observed_at: observedAt,
    today_date: slot.date,
    yesterday_date: dateMinusDays(slot.date, 1),
    observed_slot_hour: slot.hour,
    days: out,
  };
}

/**
 * 画面で「営業終了後の降雪」を数えるための、直近 N 時間の毎時 snow1h（cm）。
 * 対象はスキー場に紐づいた観測点だけ。値は品質0のみ（無効・欠測・スナップショット無しは null）。
 * 配列の i 番目は first_hour から i 時間後の正時（その直前1時間の降雪）。
 */
function buildHourlyDoc({ snapshotsRoot, observedAt, generatedAt, stationIds, hours = 48 }) {
  const firstHour = shiftHour(observedAt, -(hours - 1));
  const ids = Array.from(new Set(stationIds.map(String))).sort((a, b) => a.localeCompare(b, "en"));
  const series = {};
  for (const id of ids) series[id] = new Array(hours).fill(null);
  let snapshotsFound = 0;
  for (let i = 0; i < hours; i += 1) {
    const hourIso = shiftHour(firstHour, i);
    const snap = loadJsonIfExists(path.join(snapshotsRoot, snapshotRelPath(hourIso)));
    if (!snap || !snap.stations) continue;
    snapshotsFound += 1;
    for (const id of ids) {
      const st = snap.stations[id];
      if (st && st.snow1h_q === 0 && typeof st.snow1h === "number" && Number.isFinite(st.snow1h)) {
        series[id][i] = st.snow1h;
      }
    }
  }
  return {
    meta: baseMeta({
      generated_at: generatedAt,
      observed_at: observedAt,
      aggregation:
        "data/amedas-snow-links.json で使う観測点だけの毎時 snow1h（cm）。stations の配列の i 番目は first_hour から i 時間後の正時で、その直前1時間の降雪。null は欠測・休止・スナップショット無し。",
    }),
    generated_at: generatedAt,
    observed_at: observedAt,
    first_hour: firstHour,
    hours,
    snapshots_found: snapshotsFound,
    stations: series,
  };
}

function usableStationIds(linksDoc) {
  const ids = new Set();
  const links = linksDoc && linksDoc.links ? linksDoc.links : {};
  for (const l of Object.values(links)) {
    if (!l) continue;
    if (l.usable === true && l.station_id != null) ids.add(String(l.station_id));
    if (Array.isArray(l.alternates)) {
      for (const alt of l.alternates) {
        if (alt && alt.usable !== false && alt.station_id != null) ids.add(String(alt.station_id));
      }
    }
  }
  return Array.from(ids);
}

function extractResorts(html) {
  const startMarker = "const RESORTS = ";
  const startIdx = html.indexOf(startMarker);
  if (startIdx === -1) throw new Error("RESORTS not found");
  let pos = startIdx + startMarker.length;
  if (html[pos] !== "[") throw new Error("Expected [");
  let depth = 1;
  const begin = pos;
  pos += 1;
  while (pos < html.length && depth > 0) {
    const ch = html[pos];
    if (ch === "[" || ch === "{") depth += 1;
    else if (ch === "]" || ch === "}") depth -= 1;
    pos += 1;
  }
  return JSON.parse(html.slice(begin, pos));
}

function normalizeOverrides(raw) {
  const out = new Map();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    if (key.startsWith("_")) continue;
    if (value == null || value === "") continue;
    out.set(String(key), String(value));
  }
  return out;
}

function chooseStation(resort, stations, overrideId) {
  const located = stations.filter((s) => s.lat != null && s.lng != null);
  if (located.length === 0) throw new Error("座標のある積雪観測所がありません");
  if (overrideId) {
    const forced = located.find((s) => s.id === overrideId);
    if (forced) return { station: forced, selectedBy: "override" };
  }
  const base = resort.elevation && Number(resort.elevation.base);
  let best = null;
  for (const st of located) {
    const dist = haversineKm(resort.lat, resort.lng, st.lat, st.lng);
    if (!best) {
      best = { station: st, dist };
      continue;
    }
    const closer = dist < best.dist - 1e-9;
    const tied = Math.abs(dist - best.dist) <= 1e-9;
    let betterTie = false;
    if (tied) {
      const baseN = Number.isFinite(base) ? base : null;
      const da = baseN == null || st.alt_m == null ? Number.POSITIVE_INFINITY : Math.abs(st.alt_m - baseN);
      const db =
        baseN == null || best.station.alt_m == null
          ? Number.POSITIVE_INFINITY
          : Math.abs(best.station.alt_m - baseN);
      if (da < db - 1e-9) betterTie = true;
      else if (Math.abs(da - db) <= 1e-9 && st.id < best.station.id) betterTie = true;
    }
    if (closer || betterTie) best = { station: st, dist };
  }
  return { station: best.station, selectedBy: "nearest" };
}

const FUSION_ALT_MAX = 2;

function linkRecordForStation(resort, station, selectedBy) {
  const dist = haversineKm(resort.lat, resort.lng, station.lat, station.lng);
  const base = resort.elevation ? Number(resort.elevation.base) : NaN;
  const top = resort.elevation ? Number(resort.elevation.top) : NaN;
  const alt = station.alt_m;
  return {
    resort_id: resort.id,
    resort_name: resort.name,
    station_id: station.id,
    station_name: station.name,
    station_name_en: station.name_en || null,
    station_lat: round2(station.lat),
    station_lng: round2(station.lng),
    station_alt_m: alt,
    dist_km: round2(dist),
    elev_diff_base_m: Number.isFinite(base) && alt != null ? Math.round(alt - base) : null,
    elev_diff_top_m: Number.isFinite(top) && alt != null ? Math.round(alt - top) : null,
    usable: dist <= MAX_USABLE_KM,
    selected_by: selectedBy,
  };
}

/** primary 以外で距離が近い積雪観測所（融合用・最大 FUSION_ALT_MAX 件） */
function chooseAlternateStations(resort, stations, primaryId) {
  const candidates = stations
    .filter((s) => s.id !== primaryId && s.lat != null && s.lng != null)
    .map((st) => ({
      station: st,
      dist: haversineKm(resort.lat, resort.lng, st.lat, st.lng),
    }))
    .filter((x) => x.dist <= MAX_USABLE_KM)
    .sort((a, b) => a.dist - b.dist);
  return candidates.slice(0, FUSION_ALT_MAX).map((x) => x.station);
}

function linkOne(resort, stations, overrideId) {
  const { station, selectedBy } = chooseStation(resort, stations, overrideId);
  const primary = linkRecordForStation(resort, station, selectedBy);
  const alts = chooseAlternateStations(resort, stations, station.id).map((st) =>
    linkRecordForStation(resort, st, "alternate")
  );
  if (alts.length > 0) primary.alternates = alts;
  return primary;
}

function buildLinksDocument({ resorts, table, overrides, generatedAt }) {
  const stations = snowStationsFromTable(table);
  const map = normalizeOverrides(overrides);
  const links = {};
  const ignored = [];
  for (const resort of resorts) {
    const key = String(resort.id);
    let overrideId = map.get(key) || null;
    if (overrideId && !stations.some((s) => s.id === overrideId)) {
      ignored.push({ resort_id: key, station_id: overrideId });
      overrideId = null;
    }
    links[key] = linkOne(resort, stations, overrideId);
  }
  const ids = Object.keys(links).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  const ordered = {};
  for (const id of ids) ordered[id] = links[id];
  return {
    meta: baseMeta({
      generated_at: generatedAt,
      max_usable_km: MAX_USABLE_KM,
      resort_count: ids.length,
      snow_station_count: stations.length,
      elev_diff_definition: "elev_diff_base_m = 観測所標高 - elevation.base。elev_diff_top_m = 観測所標高 - elevation.top。正なら観測所の方が高い。",
      usable_rule: "大圏距離が 40km を超えると usable:false。上書きでも距離判定は変えない。",
    }),
    generated_at: generatedAt,
    links: ordered,
    ignored_overrides: ignored,
  };
}

function percentile(sorted, p) {
  if (sorted.length === 0) return null;
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function summarizeLinks(doc) {
  const rows = Object.values(doc.links || {});
  const dists = rows.map((r) => r.dist_km).sort((a, b) => a - b);
  const absBase = rows
    .map((r) => (r.elev_diff_base_m == null ? null : Math.abs(r.elev_diff_base_m)))
    .filter((n) => n != null)
    .sort((a, b) => a - b);
  const buckets = [
    ["0-5km", (d) => d < 5],
    ["5-10km", (d) => d >= 5 && d < 10],
    ["10-15km", (d) => d >= 10 && d < 15],
    ["15-20km", (d) => d >= 15 && d < 20],
    ["20-30km", (d) => d >= 20 && d < 30],
    ["30-40km", (d) => d >= 30 && d <= 40],
    [">40km", (d) => d > 40],
  ];
  const elevBuckets = [
    ["0-100m", (n) => n <= 100],
    ["101-200m", (n) => n > 100 && n <= 200],
    ["201-400m", (n) => n > 200 && n <= 400],
    ["401-800m", (n) => n > 400 && n <= 800],
    [">800m", (n) => n > 800],
  ];
  const unusable = rows.filter((r) => r.usable === false).sort((a, b) => b.dist_km - a.dist_km);
  return {
    resort_count: rows.length,
    usable_false: unusable.length,
    override_count: rows.filter((r) => r.selected_by === "override").length,
    dist_min_km: dists[0] ?? null,
    dist_p50_km: percentile(dists, 50),
    dist_p90_km: percentile(dists, 90),
    dist_max_km: dists[dists.length - 1] ?? null,
    elev_abs_base_p50_m: percentile(absBase, 50),
    elev_abs_base_p90_m: percentile(absBase, 90),
    elev_abs_base_max_m: absBase[absBase.length - 1] ?? null,
    dist_buckets: Object.fromEntries(buckets.map(([name, fn]) => [name, rows.filter((r) => fn(r.dist_km)).length])),
    elev_abs_base_buckets: Object.fromEntries(
      elevBuckets.map(([name, fn]) => [name, absBase.filter(fn).length])
    ),
    farthest_unusable: unusable.slice(0, 15).map((r) => ({
      resort_id: r.resort_id,
      resort_name: r.resort_name,
      station_name: r.station_name,
      dist_km: r.dist_km,
      elev_diff_base_m: r.elev_diff_base_m,
    })),
  };
}

/**
 * main へ最新値を載せるか決める。
 * GitHub の schedule は毎時指定でも数時間空くことがあるため、「JST の時刻が3の倍数か」ではなく
 * 「前回載せた観測時刻から何時間たったか」で決める（空いた後の最初の実行で必ず載せる）。
 *  - 手動実行は常に載せる
 *  - 前回が無い／積雪観測の有無（全点休止かどうか）が変わったときは載せる
 *  - 積雪が出ている時期は 3 時間以上、全点休止の時期は 20 時間以上たったら載せる
 *  - 観測時刻が進んでいなければ載せない
 */
function decidePublish({ event, prev, next, seasonGapHours = 3, offSeasonGapHours = 20 }) {
  const active = (d) => !!(d && d.status === "ok" && Number(d.active_station_count) > 0);
  if (event === "workflow_dispatch") return { publish: true, reason: "workflow_dispatch" };
  if (!next || !next.observed_at || !Number.isFinite(Date.parse(next.observed_at))) {
    return { publish: false, reason: "no_new_observation" };
  }
  if (!prev || !prev.observed_at || !Number.isFinite(Date.parse(prev.observed_at))) {
    return { publish: true, reason: "first_publish" };
  }
  if (active(prev) !== active(next)) return { publish: true, reason: "season_change" };
  const gap = (Date.parse(next.observed_at) - Date.parse(prev.observed_at)) / 3600000;
  if (!(gap > 0)) return { publish: false, reason: "not_newer" };
  const need = active(next) ? seasonGapHours : offSeasonGapHours;
  if (gap >= need) return { publish: true, reason: `gap_${Math.round(gap)}h` };
  return { publish: false, reason: `gap_${Math.round(gap * 10) / 10}h_below_${need}h` };
}

module.exports = {
  buildHourlyDoc,
  usableStationIds,
  decidePublish,
  SOURCE,
  SOURCE_NOTE,
  URLS,
  USER_AGENT,
  ELEMENTS,
  MAX_USABLE_KM,
  dmsToDeg,
  isSnowStation,
  normalizeReading,
  readingFields,
  formatJst,
  parseLatestTime,
  shiftHour,
  stampOf,
  snapshotRelPath,
  statisticalSlot,
  snowStationsFromTable,
  buildSnapshot,
  haversineKm,
  mergeSnapshotFirstWins,
  mergeSnapshotsIntoDaily,
  buildRecentDoc,
  dateMinusDays,
  writeJsonAtomic,
  loadJsonIfExists,
  extractResorts,
  normalizeOverrides,
  buildLinksDocument,
  summarizeLinks,
  chooseStation,
  linkOne,
  emptyAggregate,
  foldValues,
};
