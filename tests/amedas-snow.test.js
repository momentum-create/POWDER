const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const os = require("os");
const lib = require("../scripts/lib/amedas-snow");

const fixtureDir = path.join(__dirname, "fixtures", "amedas");
const table = JSON.parse(fs.readFileSync(path.join(fixtureDir, "table.json"), "utf8"));
const map = JSON.parse(fs.readFileSync(path.join(fixtureDir, "map.json"), "utf8"));
const resorts = JSON.parse(fs.readFileSync(path.join(fixtureDir, "resorts.json"), "utf8"));

test("品質0の0cmは欠測にしない", () => {
  const n = lib.normalizeReading([0, 0]);
  assert.equal(n.value, 0);
  assert.equal(n.quality, 0);
  assert.equal(n.suspect, null);
});

test("品質5は休止として値を捨て、品質6と欠測は null", () => {
  assert.deepEqual(lib.normalizeReading([12, 5]), { value: null, quality: 5, suspect: null });
  assert.deepEqual(lib.normalizeReading([2, 6]), { value: null, quality: 6, suspect: null });
  assert.deepEqual(lib.normalizeReading(null), { value: null, quality: null, suspect: null });
  assert.deepEqual(lib.normalizeReading([null, 6]), { value: null, quality: 6, suspect: null });
});

test("品質1は有効値にせず suspect に残す", () => {
  assert.deepEqual(lib.normalizeReading([3, 1]), { value: null, quality: 1, suspect: 3 });
  assert.deepEqual(lib.normalizeReading([4, 4]), { value: null, quality: 4, suspect: null });
});

test("elems の6桁目が積雪", () => {
  assert.equal(lib.isSnowStation("11112110"), true);
  assert.equal(lib.isSnowStation("01000100"), true);
  assert.equal(lib.isSnowStation("11111011"), false);
  assert.equal(lib.isSnowStation("1111"), false);
});

test("緯度経度は度と分", () => {
  assert.equal(lib.dmsToDeg([40, 38.9]), 40 + 38.9 / 60);
  assert.equal(lib.dmsToDeg([140, 50.9]), 140 + 50.9 / 60);
});

test("latest_time は正時に切り捨てる", () => {
  const parsed = lib.parseLatestTime("2026-10-29T20:50:00+09:00\n");
  assert.equal(parsed.latestTime, "2026-10-29T20:50:00+09:00");
  assert.equal(parsed.observedAt, "2026-10-29T20:00:00+09:00");
  assert.equal(parsed.stamp, "20261029200000");
});

test("0時は前日の24時", () => {
  assert.deepEqual(lib.statisticalSlot("2026-10-29T00:00:00+09:00"), {
    date: "2026-10-28",
    hour: 24,
  });
  assert.deepEqual(lib.statisticalSlot("2026-11-01T00:00:00+09:00"), {
    date: "2026-10-31",
    hour: 24,
  });
  assert.deepEqual(lib.statisticalSlot("2026-10-28T01:00:00+09:00"), {
    date: "2026-10-28",
    hour: 1,
  });
});

test("全点休止のスナップショットは古い積雪を持たない", () => {
  const doc = lib.buildSnapshot({
    table,
    map: {
      "10001": { snow: [40, 5], snow1h: [3, 5], temp: [1, 5] },
      "10002": { snow: [9, 5] },
      "10004": { snow: [null, 5] },
    },
    observedAt: "2026-08-01T12:00:00+09:00",
    latestTime: "2026-08-01T12:10:00+09:00",
    generatedAt: "2026-08-01T12:16:00+09:00",
  });
  assert.equal(doc.active_station_count, 0);
  assert.equal(doc.status, "suspended");
  assert.equal(doc.generated_at, "2026-08-01T12:16:00+09:00");
  assert.equal(doc.observed_at, "2026-08-01T12:00:00+09:00");
  assert.equal(doc.meta.source, "気象庁ホームページ(アメダス)");
  for (const st of Object.values(doc.stations)) {
    assert.equal(st.snow, null);
    assert.equal(st.snow1h, null);
    assert.equal(st.temp, null);
  }
  assert.equal(doc.stations["10003"], undefined);
});

test("スナップショットは0と欠測と品質1を区別する", () => {
  const doc = lib.buildSnapshot({
    table,
    map,
    observedAt: "2026-10-29T20:00:00+09:00",
    latestTime: "2026-10-29T20:50:00+09:00",
    generatedAt: "2026-10-29T21:05:00+09:00",
  });
  assert.equal(doc.stations["10001"].snow, 0);
  assert.equal(doc.stations["10001"].snow_q, 0);
  assert.equal(doc.stations["10001"].snow1h, 0);
  assert.equal(doc.stations["10001"].snow6h, null);
  assert.equal(doc.stations["10001"].snow6h_q, 5);
  assert.equal(doc.stations["10001"].snow24h, null);
  assert.equal(doc.stations["10001"].snow24h_suspect, 3);
  assert.equal(doc.stations["10001"].precipitation24h, null);
  assert.equal(doc.stations["10001"].precipitation24h_q, 6);
  assert.equal(doc.stations["10002"].snow, null);
  assert.equal(doc.stations["10002"].snow_q, 5);
  assert.equal(doc.stations["10002"].temp, null);
  assert.equal(doc.stations["10002"].temp_suspect, -3.5);
  assert.equal(doc.stations["10004"].snow, 8);
  assert.equal(doc.active_station_count, 2);
  assert.equal(doc.status, "ok");
  assert.equal(doc.snow_station_count, 3);
});

test("最寄り観測所・標高差・40km超", () => {
  const doc = lib.buildLinksDocument({
    resorts,
    table,
    overrides: { _note: "ignore", "2": "10001" },
    generatedAt: "2026-10-29T21:00:00+09:00",
  });
  const near = doc.links["1"];
  assert.equal(near.station_id, "10001");
  assert.equal(near.selected_by, "nearest");
  assert.equal(near.usable, true);
  assert.equal(near.station_alt_m, 200);
  assert.equal(near.elev_diff_base_m, 200 - 250);
  assert.equal(near.elev_diff_top_m, 200 - 700);
  assert.ok(near.dist_km < 5);
  assert.equal(near.station_name, "近い丘");
  assert.equal(near.station_name_en, "Chikai-oka");

  const tied = doc.links["3"];
  assert.equal(tied.station_id, "10001");
  assert.equal(tied.elev_diff_base_m, 20);

  const far = doc.links["2"];
  assert.equal(far.station_id, "10001");
  assert.equal(far.selected_by, "override");
  assert.equal(far.usable, false);
  assert.ok(far.dist_km > 40);
});

test("英語名が無い観測所は station_name_en を null にする", () => {
  const doc = lib.buildLinksDocument({
    resorts,
    table,
    overrides: { "1": "10002" },
    generatedAt: "2026-10-29T21:00:00+09:00",
  });
  assert.equal(doc.links["1"].station_id, "10002");
  assert.equal(doc.links["1"].station_name_en, null);
});

test("同じ距離ならベース標高に近い観測所を選ぶ", () => {
  const tieTable = {
    "20001": { elems: "11111111", lat: [43, 0], lon: [142, 0], alt: 1000, kjName: "高い" },
    "20002": { elems: "11111111", lat: [43, 0], lon: [142, 0], alt: 210, kjName: "近い標高" },
  };
  const doc = lib.buildLinksDocument({
    resorts: [{ id: 9, name: "同地点", lat: 43, lng: 142, elevation: { base: 180, top: 900 } }],
    table: tieTable,
    overrides: {},
    generatedAt: "2026-10-29T21:00:00+09:00",
  });
  assert.equal(doc.links["9"].station_id, "20002");
  assert.equal(doc.links["9"].elev_diff_base_m, 30);
  assert.equal(doc.links["9"].elev_diff_top_m, 210 - 900);
  assert.equal(doc.links["9"].dist_km, 0);
  assert.equal(doc.links["9"].usable, true);
});

test("存在しない上書きは最寄りに戻す", () => {
  const doc = lib.buildLinksDocument({
    resorts: [resorts[0]],
    table,
    overrides: { "1": "99999" },
    generatedAt: "2026-10-29T21:00:00+09:00",
  });
  assert.equal(doc.links["1"].station_id, "10001");
  assert.equal(doc.links["1"].selected_by, "nearest");
  assert.deepEqual(doc.ignored_overrides, [{ resort_id: "1", station_id: "99999" }]);
});

test("日次要約は0を残し、欠測を0にせず、同じ時を二重加算しない", () => {
  const generatedAt = "2026-10-29T21:00:00+09:00";
  const hour1 = {
    observed_at: "2026-10-28T01:00:00+09:00",
    stations: {
      "31482": { snow: 0, snow1h: 0, temp: -1.2 },
      "12471": { snow: null, snow1h: null, temp: null },
    },
  };
  const hour2 = {
    observed_at: "2026-10-28T02:00:00+09:00",
    stations: {
      "31482": { snow: 2, snow1h: 2, temp: -3.4 },
    },
  };
  const hour2again = {
    observed_at: "2026-10-28T02:00:00+09:00",
    stations: {
      "31482": { snow: 9, snow1h: 9, temp: 5 },
    },
  };
  const midnight = {
    observed_at: "2026-10-29T00:00:00+09:00",
    stations: {
      "31482": { snow: 16, snow1h: 0, temp: -1.5 },
    },
  };
  let doc = lib.mergeSnapshotFirstWins(null, hour1, generatedAt);
  doc = lib.mergeSnapshotFirstWins(doc, hour2, generatedAt);
  doc = lib.mergeSnapshotFirstWins(doc, hour2again, generatedAt);
  doc = lib.mergeSnapshotFirstWins(doc, midnight, generatedAt);
  assert.equal(doc.days["2026-10-28"].stations["12471"], undefined);
  const st = doc.days["2026-10-28"].stations["31482"];
  assert.equal(st.snow_max_cm, 16);
  assert.equal(st.snowfall_cm, 2);
  assert.equal(st.temp_min_c, -3.4);
  assert.equal(st.temp_max_c, -1.2);
  assert.equal(st.hours[0], "1");
  assert.equal(st.hours[1], "1");
  assert.equal(st.hours[23], "1");
  assert.equal(doc.meta.source, "気象庁ホームページ(アメダス)");
  assert.match(doc.meta.note, /加工/);
});

test("日次ファイルへの再マージは既存の時を上書きしない", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "amedas-daily-"));
  const snap = {
    observed_at: "2026-10-28T06:00:00+09:00",
    stations: { "16217": { snow: 1, snow1h: 1, temp: 1.2 } },
  };
  lib.mergeSnapshotsIntoDaily(dir, [snap], "2026-10-28T06:20:00+09:00");
  lib.mergeSnapshotsIntoDaily(
    dir,
    [{ observed_at: snap.observed_at, stations: { "16217": { snow: 8, snow1h: 8, temp: -5 } } }],
    "2026-10-28T06:40:00+09:00"
  );
  const saved = JSON.parse(fs.readFileSync(path.join(dir, "2026-10.json"), "utf8"));
  const st = saved.days["2026-10-28"].stations["16217"];
  assert.equal(st.snow_max_cm, 1);
  assert.equal(st.snowfall_cm, 1);
  assert.equal(st.temp_min_c, 1.2);
  assert.equal(saved.days["2026-10-28"].station_count, 1);
});

test("画面用の要約は当日と前日だけを抜き、月をまたいでも拾う", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "amedas-recent-"));
  const gen = "2026-12-01T01:20:00+09:00";
  lib.mergeSnapshotsIntoDaily(
    dir,
    [
      { observed_at: "2026-11-30T23:00:00+09:00", stations: { "31482": { snow: 10, snow1h: 2, temp: -3 } } },
      { observed_at: "2026-12-01T00:00:00+09:00", stations: { "31482": { snow: 12, snow1h: 2, temp: -4 } } },
      { observed_at: "2026-12-01T01:00:00+09:00", stations: { "31482": { snow: 13, snow1h: 1, temp: -5 }, "12471": { snow: 0, snow1h: 0, temp: null } } },
    ],
    gen
  );
  const doc = lib.buildRecentDoc({ dailyDir: dir, observedAt: "2026-12-01T01:00:00+09:00", generatedAt: gen });
  assert.equal(doc.today_date, "2026-12-01");
  assert.equal(doc.yesterday_date, "2026-11-30");
  assert.equal(doc.observed_slot_hour, 1);
  assert.equal(doc.meta.source, "気象庁ホームページ(アメダス)");
  assert.deepEqual(Object.keys(doc.days), ["2026-11-30", "2026-12-01"]);
  const y = doc.days["2026-11-30"].stations["31482"];
  assert.equal(y.snowfall_cm, 4);
  assert.equal(y.snow_max_cm, 12);
  assert.equal(y.hours_n, 2);
  assert.equal(doc.days["2026-12-01"].stations["31482"].snowfall_cm, 1);
  assert.equal(doc.days["2026-12-01"].stations["12471"].snowfall_cm, 0);
  assert.equal(doc.days["2026-11-30"].stations["12471"], undefined);
  assert.equal(lib.dateMinusDays("2026-03-01", 1), "2026-02-28");
});
