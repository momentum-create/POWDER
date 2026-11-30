const test = require("node:test");
const assert = require("node:assert/strict");
const O = require("../scripts/snow-outlook");
const W = require("../scripts/amedas-windows");
const N = require("../scripts/amedas-nearby");

const H = 3600000;
const jst = (y, m, d, h) => W.fromJst(y, m, d, h);

function hourlyDoc(firstMs, n, fn, id = "S1") {
  const arr = [];
  for (let i = 0; i < n; i += 1) arr.push(fn(firstMs + i * H, i));
  const p = W.jst(firstMs);
  const iso = `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}T${String(p.h).padStart(2, "0")}:00:00+09:00`;
  return { first_hour: iso, hours: n, stations: { [id]: arr } };
}

test("hourlyCm: 日別の補正値に合わせて比例配分し、合計が一致する", () => {
  const mm = new Array(72).fill(0);
  mm[24 + 3] = 20; // 2日目 3時
  mm[24 + 18] = 60; // 2日目 18時
  const cm = O.hourlyCm(mm, 1, 4);
  assert.equal(cm.length, 24);
  assert.ok(Math.abs(cm.reduce((a, b) => a + b, 0) - 4) < 1e-9);
  assert.ok(Math.abs(cm[18] - 3) < 1e-9);
  const raw = O.hourlyCm(mm, 1, null);
  assert.ok(Math.abs(raw[3] - 2) < 1e-9);
  assert.equal(O.hourlyCm(mm, 5, 1), null);
  assert.equal(O.hourlyCm(null, 0, 1), null);
});

test("upcoming: 朝4時は 今〜15時 と 夜〜翌6時 に分かれる", () => {
  const today = new Array(24).fill(0);
  const next = new Array(24).fill(0);
  today[5] = 1;
  today[10] = 2;
  today[16] = 4;
  next[2] = 8;
  next[7] = 100; // 6時以降は含めない
  const up = O.upcoming(today, next, 4);
  assert.equal(up.untilClose, 3);
  assert.equal(up.overnight, 12);
  assert.equal(up.toHour, 6);
});

test("upcoming: 15時を過ぎたら夜〜翌6時だけ。翌日が無ければ24時まで", () => {
  const today = new Array(24).fill(1);
  const a = O.upcoming(today, null, 20);
  assert.equal(a.untilClose, null);
  assert.equal(a.overnight, 4);
  assert.equal(a.toHour, 24);
  const b = O.upcoming(today, new Array(24).fill(1), 20);
  assert.equal(b.overnight, 4 + 6);
  assert.equal(O.upcoming(null, null, 4), null);
});

test("jstHour は端末のタイムゾーンに依存しない", () => {
  assert.equal(O.jstHour(Date.UTC(2026, 10, 30, 19, 0)), 4); // 19:00Z = 翌4時 JST
});

test("nowLine: 観測→これから（日本語）。参考値・欠測の印が付く", () => {
  const html = O.nowLine({ cm: 5.5, tier: "reference", lastHour: 4, closeIsToday: false, complete: false }, { untilClose: 3, overnight: 12, toHour: 6 }, "ja");
  assert.match(html, /観測/);
  assert.match(html, /前日15時〜4時/);
  assert.match(html, /data-now-obs="5.5"/);
  assert.match(html, /これから/);
  assert.match(html, /今〜15時/);
  assert.match(html, /夜〜翌6時/);
  assert.match(html, /data-now-night="12"/);
  assert.match(html, /参考/);
  assert.match(html, /欠測あり/);
});

test("nowLine: 英語・観測なし・15時以降", () => {
  const en = O.nowLine({ cm: 2, tier: "primary", lastHour: 20, closeIsToday: true, complete: true }, { untilClose: null, overnight: 4, toHour: 6 }, "en");
  assert.match(en, /Observed/);
  assert.match(en, /since 15:00, to 20:00/);
  assert.match(en, /Forecast/);
  assert.doesNotMatch(en, /now–15:00/);
  assert.match(en, /night–6:00 next day/);
  const onlyFc = O.nowLine(null, { untilClose: 1, overnight: 2, toHour: 6 }, "ja");
  assert.doesNotMatch(onlyFc, /data-now-obs/);
  assert.match(onlyFc, /これから/);
  assert.equal(O.nowLine(null, null, "ja"), "");
});

test("prevDay: 前日の合計・12–18・18–24・15–24（JSTの暦日）", () => {
  // 11/29 1時〜11/30 4時。前日(11/29)の各時は stamp 値 = 時刻（例: 13時は13）
  const first = jst(2026, 11, 29, 1);
  const doc = hourlyDoc(first, 28, (t) => W.jst(t).h * (W.jst(t).d === 29 ? 1 : 0.1));
  const now = jst(2026, 11, 30, 4) + 20 * 60000;
  const r = W.prevDay(doc, null, "S1", now);
  assert.equal(r.jst, "2026-11-29");
  assert.equal(r.h12_18, 13 + 14 + 15 + 16 + 17 + 18);
  assert.equal(r.h15_18, 16 + 17 + 18);
  assert.equal(r.h18_24, 19 + 20 + 21 + 22 + 23 + 0); // 24時 = 翌0時の観測（この値は 0 * 0.1）
});

test("prevBands: アメダスは15–18/18–24、古い推計は12–18/18–24", () => {
  const a = O.prevBands({ sourceKind: "amedas", h15_18: 1, h18_24: 2 }, "ja", 0);
  assert.deepEqual(a.labels, ["前日15–18時（アメダス）", "前日18–24時（アメダス）"]);
  assert.equal(a.a, 1);
  const f = O.prevBands({ sourceKind: "forecast", h15_18: 3, h18_24: null }, "en", 2);
  assert.match(f.labels[0], /Prev 15–18 \(D-1\)/);
  assert.equal(f.missing[1], true);
  const j = O.prevBands({ sourceKind: "jma-est", h12_18: 4, h18_24: 5 }, "ja", 0);
  assert.match(j.labels[0], /12–18/);
  assert.equal(O.prevBands(null, "ja", 0), null);
});

test("prevDay: 24時（翌0時）の観測も前日に入れる。欠けが多い帯は null", () => {
  const first = jst(2026, 11, 29, 1);
  const doc = hourlyDoc(first, 28, () => 1);
  const now = jst(2026, 11, 30, 4);
  const r = W.prevDay(doc, null, "S1", now);
  assert.equal(r.total, 24);
  assert.equal(r.h15_24, 9);
  const sparse = hourlyDoc(first, 28, (t) => (W.jst(t).h % 2 === 0 ? 1 : null));
  assert.equal(W.prevDay(sparse, null, "S1", now), null); // どの帯も3/4に満たない
  assert.equal(W.prevDay(null, null, "S1", now), null);
});

function nearbyData(doc, live) {
  return {
    links: { links: { 1: { station_id: "S1", station_name: "テスト", usable: true, dist_km: 5, elev_diff_base_m: 100, station_alt_m: 500 }, 2: { station_id: "S1", station_name: "テスト", usable: true, dist_km: 30, elev_diff_base_m: 100, station_alt_m: 500 }, 3: { station_id: "S1", usable: false } } },
    latest: { status: "ok", active_station_count: 10, observed_at: "2026-11-30T04:00:00+09:00", stations: { S1: { name: "テスト", snow: 40, snow1h: 1, snow6h: 3, snow24h: 9 } } },
    recent: null,
    hourly: doc,
    live,
  };
}

test("afterTotal / prevDay（AmedasNearby）: tier が付き、使えない紐づけは null", () => {
  const doc = hourlyDoc(jst(2026, 11, 29, 4), 25, () => 1);
  const now = jst(2026, 11, 30, 4) + 20 * 60000;
  const d = nearbyData(doc, null);
  const a1 = N.afterTotal(1, d, now);
  assert.equal(a1.tier, "primary");
  assert.equal(a1.cm, 13);
  assert.equal(a1.lastHour, 4);
  assert.equal(N.afterTotal(2, d, now).tier, "reference");
  assert.equal(N.afterTotal(3, d, now), null);
  assert.equal(N.afterTotal(99, d, now), null);
  const p = N.prevDay(1, d, now);
  assert.equal(p.tier, "primary");
  assert.equal(p.h15_24, 9);
  assert.equal(N.prevDay(3, d, now), null);
});
