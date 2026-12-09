const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const W = require("../scripts/amedas-windows");
const N = require("../scripts/amedas-nearby");
const lib = require("../scripts/lib/amedas-snow");

const H = 3600000;
const jst = (y, m, d, h) => W.fromJst(y, m, d, h);

/** first から n 時間分。値は fn(その正時の epoch ms)。 */
function hourlyDoc(firstMs, n, fn, id = "S1") {
  const arr = [];
  for (let i = 0; i < n; i += 1) arr.push(fn(firstMs + i * H));
  const p = W.jst(firstMs);
  const iso = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}T${String(p.h).padStart(2, "0")}:00:00+09:00`;
  return { first_hour: iso, hours: n, stations: { [id]: arr } };
}

test("朝4時: 前日15〜24時（9時間）と0〜4時（4時間）に分けて足す", () => {
  const first = jst(2026, 11, 29, 4);
  const doc = hourlyDoc(first, 25, () => 1); // 11/29 4時〜11/30 4時、毎時1cm
  const last = jst(2026, 11, 30, 4);
  const a = W.afterClosing(doc, null, "S1", last);
  assert.equal(a.closeIsToday, false);
  assert.equal(a.closeMd, "11/29");
  assert.equal(a.eve.expected, 9);
  assert.equal(a.eve.cm, 9);
  assert.equal(a.night.expected, 4);
  assert.equal(a.night.cm, 4);
  assert.equal(a.total.cm, 13);
  assert.equal(a.total.complete, true);
  assert.equal(a.lastHour, 4);
  assert.equal(a.eveToHour, 24);
});

test("夕方20時: 今日15時以降だけ（0時をまたがない）", () => {
  const first = jst(2026, 11, 30, 0);
  const doc = hourlyDoc(first, 21, () => 0.5);
  const a = W.afterClosing(doc, null, "S1", jst(2026, 11, 30, 20));
  assert.equal(a.closeIsToday, true);
  assert.equal(a.night, null);
  assert.equal(a.eve.expected, 5);
  assert.equal(a.eve.cm, 2.5);
  assert.equal(a.eveToHour, 20);
});

test("ちょうど0時の観測は前日15〜24時として数える", () => {
  const doc = hourlyDoc(jst(2026, 11, 29, 10), 15, () => 1);
  const a = W.afterClosing(doc, null, "S1", jst(2026, 11, 30, 0));
  assert.equal(a.eve.expected, 9);
  assert.equal(a.night, null);
  assert.equal(a.lastHour, 24);
});

test("月またぎでも前日15時から数える", () => {
  const doc = hourlyDoc(jst(2026, 11, 30, 10), 24, () => 1);
  const a = W.afterClosing(doc, null, "S1", jst(2026, 12, 1, 3));
  assert.equal(a.closeMd, "11/30");
  assert.equal(a.eve.expected, 9);
  assert.equal(a.night.expected, 3);
  assert.equal(a.total.cm, 12);
});

test("欠測時間は足さず、complete にしない。全部欠測なら cm は null", () => {
  const first = jst(2026, 11, 29, 4);
  const doc = hourlyDoc(first, 25, (t) => (t === jst(2026, 11, 29, 20) ? null : 1));
  const a = W.afterClosing(doc, null, "S1", jst(2026, 11, 30, 4));
  assert.equal(a.eve.valid, 8);
  assert.equal(a.eve.cm, 8);
  assert.equal(a.eve.complete, false);
  assert.equal(a.total.complete, false);
  const none = hourlyDoc(first, 25, () => null);
  const b = W.afterClosing(none, null, "S1", jst(2026, 11, 30, 4));
  assert.equal(b.total.cm, null);
});

test("0cm と欠測は区別する（降っていなければ 0）", () => {
  const doc = hourlyDoc(jst(2026, 11, 29, 4), 25, () => 0);
  const a = W.afterClosing(doc, null, "S1", jst(2026, 11, 30, 4));
  assert.equal(a.total.cm, 0);
  assert.equal(a.total.complete, true);
});

test("ライブ値は静的ファイルの後ろに足され、最新の正時が進む", () => {
  const doc = hourlyDoc(jst(2026, 11, 29, 4), 24, () => 1); // 〜11/30 3時
  const live = { [String(jst(2026, 11, 30, 4))]: { S1: 3 } };
  assert.equal(W.latestKnownHour(doc, live), jst(2026, 11, 30, 4));
  const a = W.afterClosing(doc, live, "S1", W.latestKnownHour(doc, live));
  assert.equal(a.night.cm, 3 + 3); // 1,2,3時=1cm ずつ + 4時=3cm
});

test("ライブで取る正時: 静的が新しければ空、遅れていれば最大4件", () => {
  const doc = hourlyDoc(jst(2026, 11, 30, 0), 7, () => 0); // 〜6時
  assert.deepEqual(W.liveHoursNeeded(doc, jst(2026, 11, 30, 6) + 20 * 60000), []);
  assert.deepEqual(W.liveHoursNeeded(doc, jst(2026, 11, 30, 7) + 3 * 60000), []); // 7時は公開前（公開の遅れ）
  assert.deepEqual(W.liveHoursNeeded(doc, jst(2026, 11, 30, 7) + 20 * 60000), [jst(2026, 11, 30, 7)]);
  const many = W.liveHoursNeeded(doc, jst(2026, 11, 30, 15) + 20 * 60000);
  assert.equal(many.length, 4);
  assert.equal(many[3], jst(2026, 11, 30, 15));
  assert.deepEqual(W.liveHoursNeeded(null, Date.now()), []);
});

test("snow1h の取り出しは品質0の値だけ。欠測は null", () => {
  const out = W.extractSnow1h(
    { A: { snow1h: [2, 0] }, B: { snow1h: [3, 1] }, C: { snow1h: [null, 6] }, D: {} },
    ["A", "B", "C", "D", "Z"]
  );
  assert.deepEqual(out, { A: 2, B: null, C: null });
});

test("fetchLive: 必要な時間だけ取り、404 は欠測、通信節約・無効時は取らない", async () => {
  const doc = hourlyDoc(jst(2026, 11, 30, 0), 5, () => 0); // 〜4時
  const now = jst(2026, 11, 30, 6) + 20 * 60000; // 5時と6時が必要
  const urls = [];
  const fetchFn = async (url) => {
    urls.push(url);
    if (url.includes("20261130060000")) return { ok: false, json: async () => null };
    return { ok: true, json: async () => ({ S1: { snow1h: [2, 0] }, S2: { snow1h: [1, 0] } }) };
  };
  const live = await W.fetchLive(doc, ["S1"], now, { fetchFn, noCache: true });
  assert.equal(urls.length, 2);
  assert.deepEqual(Object.keys(live), [String(jst(2026, 11, 30, 5))]);
  assert.deepEqual(live[String(jst(2026, 11, 30, 5))], { S1: 2 });
  assert.deepEqual(await W.fetchLive(doc, ["S1"], now, { fetchFn, noCache: true, disabled: true }), {});
  const throwing = async () => {
    throw new Error("offline");
  };
  assert.deepEqual(await W.fetchLive(doc, ["S1"], now, { fetchFn: throwing, noCache: true }), {});
});

test("buildHourlyDoc: スナップショットから対象観測点の毎時 snow1h を並べる", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "amedas-hourly-"));
  const observedAt = "2026-11-30T05:00:00+09:00";
  const put = (iso, st) => {
    const file = path.join(dir, lib.snapshotRelPath(iso));
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify({ observed_at: iso, stations: st }));
  };
  put("2026-11-30T05:00:00+09:00", { S1: { snow1h: 2, snow1h_q: 0 }, S2: { snow1h: 9, snow1h_q: 0 } });
  put("2026-11-30T04:00:00+09:00", { S1: { snow1h: null, snow1h_q: 6 } });
  put("2026-11-30T03:00:00+09:00", { S1: { snow1h: 0, snow1h_q: 0 } });
  const doc = lib.buildHourlyDoc({ snapshotsRoot: dir, observedAt, generatedAt: "x", stationIds: ["S1", "S1"], hours: 4 });
  assert.equal(doc.first_hour, "2026-11-30T02:00:00+09:00");
  assert.deepEqual(Object.keys(doc.stations), ["S1"]);
  assert.deepEqual(doc.stations.S1, [null, 0, null, 2]);
  assert.equal(doc.snapshots_found, 3);
  assert.equal(W.hourlyLastMs(doc), jst(2026, 11, 30, 5));
});

test("usableStationIds は usable な観測点だけ重複なしで返す", () => {
  const ids = lib.usableStationIds({
    links: { 1: { station_id: "A", usable: true }, 2: { station_id: "A", usable: true }, 3: { station_id: "B", usable: false }, 4: { station_id: 5, usable: true } },
  });
  assert.deepEqual(ids.sort(), ["5", "A"]);
});

test("usableStationIds は alternates の局も含める", () => {
  const ids = lib.usableStationIds({
    links: {
      1: {
        station_id: "A",
        usable: true,
        alternates: [
          { station_id: "B", usable: true },
          { station_id: "C", usable: false },
        ],
      },
    },
  });
  assert.deepEqual(ids.sort(), ["A", "B"]);
});

function nearbyData(doc, live) {
  return {
    links: {
      links: {
        1: { station_id: "S1", station_name: "テスト", usable: true, dist_km: 5, elev_diff_base_m: 100, station_alt_m: 500 },
      },
    },
    latest: {
      status: "ok",
      active_station_count: 10,
      observed_at: "2026-11-30T04:00:00+09:00",
      stations: { S1: { name: "テスト", snow: 40, snow1h: 1, snow6h: 3, snow24h: 9 } },
    },
    recent: null,
    hourly: doc,
    live,
  };
}

test("近くの実測ブロックに「営業終了後の降雪」が出る（日本語・英語）", () => {
  const doc = hourlyDoc(jst(2026, 11, 29, 4), 25, () => 1);
  const now = jst(2026, 11, 30, 4) + 20 * 60000;
  const info = N.buildInfo(1, nearbyData(doc, null), now);
  assert.equal(info.after.total.cm, 13);
  const ja = N.render(info, "ja");
  assert.match(ja, /営業終了後の降雪/);
  assert.match(ja, /前日15–24時/);
  assert.match(ja, /0–4時/);
  assert.match(ja, /4時までの観測/);
  assert.match(ja, /data-amedas-after="13"/);
  const en = N.render(info, "en");
  assert.match(en, /Snow after closing/);
  assert.match(en, /Yest\. 15–24h/);
  assert.match(en, /observed to 4:00/);
});

test("営業終了後の降雪は6時間以上古いと出さない。ライブで新しければ出す", () => {
  const doc = hourlyDoc(jst(2026, 11, 29, 4), 25, () => 1);
  const late = jst(2026, 11, 30, 4) + 7 * H;
  assert.equal(N.buildInfo(1, nearbyData(doc, null), late).after, null);
  const live = { [String(jst(2026, 11, 30, 10))]: { S1: 2 } };
  const info = N.buildInfo(1, nearbyData(doc, live), jst(2026, 11, 30, 10) + 15 * 60000);
  assert.equal(info.after.lastHour, 10);
});

test("静的ファイルが無い・観測点が無いときは何も足さない（既存表示を壊さない）", () => {
  assert.equal(N.buildInfo(1, nearbyData(null, null), jst(2026, 11, 30, 4)).after, null);
  const doc = hourlyDoc(jst(2026, 11, 29, 4), 25, () => 1, "OTHER");
  assert.equal(N.buildInfo(1, nearbyData(doc, null), jst(2026, 11, 30, 4) + 600000).after, null);
});
