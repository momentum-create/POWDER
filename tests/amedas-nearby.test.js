const test = require("node:test");
const assert = require("node:assert/strict");
const N = require("../scripts/amedas-nearby");

const NOW = Date.parse("2026-11-30T10:20:00+09:00");

function link(over) {
  return Object.assign(
    {
      station_id: "31482",
      station_name: "酸ケ湯",
      station_alt_m: 890,
      dist_km: 7.2,
      elev_diff_base_m: 200,
      elev_diff_top_m: -300,
      usable: true,
    },
    over || {}
  );
}

function station(over) {
  return Object.assign(
    {
      name: "酸ケ湯",
      snow: 56,
      snow_q: 0,
      snow1h: 0,
      snow6h: 2,
      snow12h: 5,
      snow24h: 11,
      temp: -4.4,
    },
    over || {}
  );
}

function data(over) {
  const d = {
    links: { links: { "10": link() } },
    latest: {
      observed_at: "2026-11-30T10:00:00+09:00",
      status: "ok",
      active_station_count: 330,
      stations: { "31482": station() },
    },
    recent: {
      observed_at: "2026-11-30T10:00:00+09:00",
      today_date: "2026-11-30",
      yesterday_date: "2026-11-29",
      observed_slot_hour: 10,
      days: {
        "2026-11-29": { stations: { "31482": { snowfall_cm: 29, hours_n: 24 } } },
        "2026-11-30": { stations: { "31482": { snowfall_cm: 3, hours_n: 10 } } },
      },
    },
  };
  return Object.assign(d, over || {});
}

test("距離15km以内かつベース標高差400m以内だけ primary", () => {
  assert.equal(N.classify(link()), "primary");
  assert.equal(N.classify(link({ dist_km: 15, elev_diff_base_m: -400 })), "primary");
  assert.equal(N.classify(link({ dist_km: 15.01 })), "reference");
  assert.equal(N.classify(link({ elev_diff_base_m: 401 })), "reference");
  assert.equal(N.classify(link({ elev_diff_base_m: null })), "reference");
});

test("usable:false と紐づけなしは出さない", () => {
  assert.equal(N.classify(link({ usable: false })), null);
  assert.equal(N.classify(null), null);
  assert.equal(N.buildInfo(10, data({ links: { links: { "10": link({ usable: false }) } } }), NOW), null);
  assert.equal(N.buildInfo(999, data(), NOW), null);
});

test("全点休止の時期（active 0）は null で古い値を見せない", () => {
  const d = data();
  d.latest = { observed_at: "2026-08-01T12:00:00+09:00", status: "suspended", active_station_count: 0, stations: { "31482": station({ snow: null }) } };
  assert.equal(N.buildInfo(10, d, NOW), null);
  assert.equal(N.renderFor && N.render(N.buildInfo(10, d, NOW), "ja"), "");
});

test("観測が古いときは値を出さず更新待ちにする", () => {
  const later = Date.parse("2026-11-30T17:00:00+09:00");
  const info = N.buildInfo(10, data(), later);
  assert.equal(info.stale, true);
  const html = N.render(info, "ja");
  assert.match(html, /amedas-nearby--stale/);
  assert.match(html, /実測の更新待ち/);
  assert.doesNotMatch(html, /amedas-cell__v/);
  assert.match(N.render(info, "en"), /Waiting for a fresh observation/);
});

test("0cm は 0 として出し、欠測は — にして区別する", () => {
  const d = data();
  d.latest.stations["31482"] = station({ snow1h: 0, snow6h: null, snow24h: null });
  const html = N.render(N.buildInfo(10, d, NOW), "ja");
  const cells = html.split('<div class="amedas-cell').slice(1);
  assert.equal(cells.length, 6);
  assert.match(cells[0], /<span class="amedas-cell__v">0<small>cm<\/small>/);
  assert.doesNotMatch(cells[0], /amedas-cell--na/);
  assert.match(cells[1], /amedas-cell--na/);
  assert.match(cells[1], /<span class="amedas-cell__v">—<\/span>/);
  assert.match(cells[2], /amedas-cell--na/);
});

test("この観測点が休止・欠測だけのときは注記だけ", () => {
  const d = data();
  d.latest.stations["31482"] = station({ snow: null, snow1h: null, snow6h: null, snow12h: null, snow24h: null });
  const info = N.buildInfo(10, d, NOW);
  assert.equal(info.empty, true);
  assert.match(N.render(info, "ja"), /休止中か欠測/);
  assert.match(N.render(info, "en"), /suspended or missing/);
});

test("前日と当日は有効な時間数で判定し、欠測ありを示す", () => {
  const info = N.buildInfo(10, data(), NOW);
  assert.deepEqual(info.yesterday, { cm: 29, hours: 24, partial: false });
  assert.equal(info.today.cm, 3);
  assert.equal(info.today.untilHour, 10);
  const d = data();
  d.recent.days["2026-11-29"].stations["31482"].hours_n = 20;
  const partial = N.buildInfo(10, d, NOW);
  assert.equal(partial.yesterday.partial, true);
  assert.match(N.render(partial, "ja"), /欠測あり/);
  d.recent.days["2026-11-29"].stations["31482"].hours_n = 17;
  assert.equal(N.buildInfo(10, d, NOW).yesterday, null);
});

test("前日の降雪が0cmでも0として出す（欠測と混同しない）", () => {
  const d = data();
  d.recent.days["2026-11-29"].stations["31482"].snowfall_cm = 0;
  const info = N.buildInfo(10, d, NOW);
  assert.deepEqual(info.yesterday, { cm: 0, hours: 24, partial: false });
  d.recent.days["2026-11-29"].stations["31482"].snowfall_cm = null;
  assert.equal(N.buildInfo(10, d, NOW).yesterday, null);
});

test("latest と recent の観測時刻が違うときは前日・当日を使わない", () => {
  const d = data();
  d.recent.observed_at = "2026-11-30T07:00:00+09:00";
  const info = N.buildInfo(10, d, NOW);
  assert.equal(info.yesterday, null);
  assert.equal(info.today, null);
  assert.equal(info.snow24h, 11);
});

test("reference は理由つきの注記を出す", () => {
  const d = data({ links: { links: { "10": link({ dist_km: 28.4, elev_diff_base_m: 620 }) } } });
  const ja = N.render(N.buildInfo(10, d, NOW), "ja");
  assert.match(ja, /amedas-nearby--reference/);
  assert.match(ja, /観測点が遠い（約28.4km）/);
  assert.match(ja, /標高差が大きい（ベース比 \+620m）/);
  const en = N.render(N.buildInfo(10, d, NOW), "en");
  assert.match(en, /Reference only:/);
  assert.match(en, /station is far \(~28.4 km\)/);
  assert.match(en, /\+620 m vs base/);
});

test("primary には参考の注記を付けない", () => {
  const html = N.render(N.buildInfo(10, data(), NOW), "ja");
  assert.match(html, /data-amedas-tier="primary"/);
  assert.doesNotMatch(html, /参考値/);
  assert.match(html, /酸ケ湯 890m · 7.2km/);
  assert.match(html, /11\/30 10:00 観測/);
  assert.match(html, /パウダースコアと降雪量には使っていません/);
});

test("地域の前日最大は primary で前日が取れた観測点だけから出す", () => {
  const d = data({
    links: {
      links: {
        "10": link(),
        "11": link({ station_id: "16217", dist_km: 3, elev_diff_base_m: 50 }),
        "12": link({ station_id: "12471", dist_km: 30 }),
      },
    },
  });
  d.latest.stations["16217"] = station({ name: "倶知安" });
  d.latest.stations["12471"] = station({ name: "層雲峡" });
  d.recent.days["2026-11-29"].stations["16217"] = { snowfall_cm: 13, hours_n: 24 };
  d.recent.days["2026-11-29"].stations["12471"] = { snowfall_cm: 99, hours_n: 24 };
  assert.equal(N.regionYesterdayMax([10, 11, 12], d, NOW), 29);
  assert.equal(N.regionYesterdayMax([12], d, NOW), null);
  assert.equal(N.regionYesterdayMax([], d, NOW), null);
});

test("観測点名は HTML エスケープする", () => {
  const d = data({ links: { links: { "10": link({ station_name: '<img src=x onerror="1">' }) } } });
  const html = N.render(N.buildInfo(10, d, NOW), "ja");
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /&lt;img/);
});

test("積雪深の実測: primary・最新・積雪が有効なときだけ返し、日最大は当日の recent から取る", () => {
  const d = data();
  d.recent.days["2026-11-30"].stations["31482"].snow_max_cm = 61;
  const o = N.depthObservation(10, d, NOW);
  assert.equal(o.source, "amedas");
  assert.equal(o.depth_cm, 56);
  assert.equal(o.depth_max_today_cm, 61);
  assert.equal(o.station_elev_m, 890);
  assert.equal(o.dist_km, 7.2);
  assert.equal(o.station_no, "31482");
  assert.equal(o.observed_at, "2026-11-30T10:00:00+09:00");

  // 日最大は latest と同じ時刻の recent のときだけ
  const mismatch = data();
  mismatch.recent.observed_at = "2026-11-30T09:00:00+09:00";
  assert.equal(N.depthObservation(10, mismatch, NOW).depth_max_today_cm, null);
});

test("積雪深の実測: 参考止まり・古い・積雪が欠測・休止・紐づけなしは null", () => {
  assert.equal(N.depthObservation(10, data({ links: { links: { "10": link({ dist_km: 20 }) } } }), NOW), null);
  assert.equal(N.depthObservation(10, data({ links: { links: { "10": link({ usable: false }) } } }), NOW), null);
  assert.equal(N.depthObservation(99, data(), NOW), null);
  assert.equal(N.depthObservation(10, data(), NOW + 7 * 3600000), null);
  const noSnow = data();
  noSnow.latest.stations["31482"] = station({ snow: null });
  assert.equal(N.depthObservation(10, noSnow, NOW), null);
  const suspended = data();
  suspended.latest.status = "offseason";
  assert.equal(N.depthObservation(10, suspended, NOW), null);
});

test("積雪深の実測: 0cm は欠測ではなく 0 として返す", () => {
  const d = data();
  d.latest.stations["31482"] = station({ snow: 0 });
  assert.equal(N.depthObservation(10, d, NOW).depth_cm, 0);
});

test("英語ページは英語の観測点名を使い、無ければ日本語名に戻す。日本語ページは常に日本語名", () => {
  const withEn = data({ links: { links: { "10": link({ station_name_en: "Sukayu" }) } } });
  const en = N.render(N.buildInfo(10, withEn, NOW), "en");
  assert.match(en, /amedas-nearby__where[^>]*>Sukayu 890m/);
  assert.match(en, /title="Sukayu \/ 酸ケ湯 \(31482\)/);
  const ja = N.render(N.buildInfo(10, withEn, NOW), "ja");
  assert.match(ja, /amedas-nearby__where[^>]*>酸ケ湯 890m/);
  assert.doesNotMatch(ja, /Sukayu/);

  const noEn = N.render(N.buildInfo(10, data(), NOW), "en");
  assert.match(noEn, /amedas-nearby__where[^>]*>酸ケ湯 890m/);

  const evil = data({ links: { links: { "10": link({ station_name_en: '<b onmouseover="1">x' }) } } });
  const html = N.render(N.buildInfo(10, evil, NOW), "en");
  assert.doesNotMatch(html, /<b /);
});

test("データを読めないときは false を返し、画面は壊さない", async () => {
  const bad = () => Promise.resolve({ ok: false, json: () => Promise.resolve(null) });
  assert.equal(await N.load(bad), false);
  const thrown = () => Promise.reject(new Error("offline"));
  assert.equal(await N.load(thrown), false);
  assert.equal(N.renderFor(10, "ja", NOW), "");
});

test("3ファイルが読めれば true", async () => {
  const d = data();
  const map = {
    [N.URLS.links]: d.links,
    [N.URLS.latest]: d.latest,
    [N.URLS.recent]: d.recent,
  };
  const ok = (url) => Promise.resolve({ ok: true, json: () => Promise.resolve(map[url]) });
  assert.equal(await N.load(ok), true);
  assert.match(N.renderFor(10, "ja", NOW), /酸ケ湯/);
  assert.equal(N.yesterdayMaxFor([10], NOW), 29);
});

test("引数なしの load() は標準の fetch を使う（ブラウザと同じ経路）", async () => {
  const d = data();
  const map = {
    [N.URLS.links]: d.links,
    [N.URLS.latest]: d.latest,
    [N.URLS.recent]: d.recent,
  };
  const saved = globalThis.fetch;
  globalThis.fetch = (url) => Promise.resolve({ ok: true, json: () => Promise.resolve(map[url]) });
  try {
    assert.equal(await N.load(), true);
    assert.match(N.renderFor(10, "en", NOW), /Nearby observation/);
  } finally {
    globalThis.fetch = saved;
  }
});
