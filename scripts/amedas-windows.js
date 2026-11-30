/**
 * アメダスの毎時の降雪量（snow1h）から「営業終了後の降雪」を数える。ブラウザでは window.AmedasWindows、Node では require。
 *
 * ねらい: スキー場が閉まる頃（おおよそ15時）から今朝までに降った、まだ誰も滑っていない新雪を、
 * 前日15〜24時 と 0時〜今 に分けて出す。出発前（東京なら午前4時ごろ）でも、地元の人が起きてすぐでも同じ見方で使える。
 *
 * 値の意味: 毎正時の snow1h は「その時刻の直前1時間」の降雪（cm）。
 *   前日15〜24時 = 前日16時・17時…翌0時 の9個、0時〜今 = 1時・2時…最新時 の合計。
 *
 * 軽さの方針:
 *  - 基本は data/amedas-snow-hourly.json（直近48時間・対象の観測点だけ、圧縮で数KB）を1回読む。
 *  - 静的ファイルより新しい時間があるときだけ、気象庁の毎正時ファイル（圧縮約16KB）を最大 MAX_LIVE_FILES 個取りに行く。
 *    取った時間の値は localStorage に小さく残し、次回以降は取り直さない。ポーリングはしない。
 *  - 通信節約設定（saveData）のときは取りに行かない。失敗・遅延は黙って静的値に戻る。
 *  - 値は表示専用。パウダースコア・降雪量には使わない。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AmedasWindows = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var HOUR_MS = 3600000;
  var JST_MS = 9 * HOUR_MS;
  var CLOSING_HOUR = 15; // スキー場の営業終了のおおよその時刻（JST）
  var PUBLISH_LAG_MIN = 8; // 気象庁が毎正時ファイルを出すまでの目安（分）
  var MAX_LIVE_FILES = 4;
  var LIVE_TIMEOUT_MS = 6000;
  var CACHE_PREFIX = "amedas-live-v1:";
  var CACHE_KEEP = 40;
  var MAP_URL = "https://www.jma.go.jp/bosai/amedas/data/map/{stamp}.json";

  function num(v) {
    return typeof v === "number" && isFinite(v) ? v : null;
  }

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  /** epoch ms → JST の年月日時 */
  function jst(ms) {
    var d = new Date(ms + JST_MS);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours() };
  }

  /** JST の年月日時 → 正時の epoch ms（時は 24 まで可） */
  function fromJst(y, m, d, h) {
    return Date.UTC(y, m - 1, d, h) - JST_MS;
  }

  function stampOf(ms) {
    var p = jst(ms);
    return "" + p.y + pad(p.m) + pad(p.d) + pad(p.h) + "0000";
  }

  function parseIsoHour(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2})/.exec(String(iso || ""));
    if (!m) return null;
    return fromJst(+m[1], +m[2], +m[3], +m[4]);
  }

  function floorHour(ms) {
    return Math.floor(ms / HOUR_MS) * HOUR_MS;
  }

  /** いま気象庁が出しているはずの最新の正時（公開の遅れを見込む） */
  function expectedLatestHour(nowMs) {
    return floorHour(nowMs - PUBLISH_LAG_MIN * 60000);
  }

  /** 静的ファイルの最後の正時（無ければ null） */
  function hourlyLastMs(doc) {
    if (!doc || !doc.stations) return null;
    var first = parseIsoHour(doc.first_hour);
    var n = num(doc.hours);
    if (first == null || n == null || n < 1) return null;
    return first + (n - 1) * HOUR_MS;
  }

  /** 静的ファイルとライブ値を合わせた、1観測点の毎時の値。無い時間は undefined。 */
  function valueAt(doc, live, stationId, hourMs) {
    var key = String(hourMs);
    var lv = live && live[key];
    if (lv && Object.prototype.hasOwnProperty.call(lv, stationId)) return lv[stationId];
    if (!doc || !doc.stations) return undefined;
    var arr = doc.stations[stationId];
    var first = parseIsoHour(doc.first_hour);
    if (!arr || first == null) return undefined;
    var i = Math.round((hourMs - first) / HOUR_MS);
    if (i < 0 || i >= arr.length) return undefined;
    return arr[i] === undefined ? null : arr[i];
  }

  /** 最新の正時（ライブを含む）。観測点に関係なく全体で1つ。 */
  function latestKnownHour(doc, live) {
    var last = hourlyLastMs(doc);
    if (live) {
      Object.keys(live).forEach(function (k) {
        var t = Number(k);
        if (isFinite(t) && (last == null || t > last)) {
          var any = false;
          for (var id in live[k]) {
            if (Object.prototype.hasOwnProperty.call(live[k], id)) {
              any = true;
              break;
            }
          }
          if (any) last = t;
        }
      });
    }
    return last;
  }

  function sumRange(doc, live, stationId, fromExclusive, toInclusive) {
    var expected = 0;
    var valid = 0;
    var total = 0;
    for (var t = fromExclusive + HOUR_MS; t <= toInclusive; t += HOUR_MS) {
      expected += 1;
      var v = valueAt(doc, live, stationId, t);
      if (num(v) != null) {
        valid += 1;
        total += v;
      }
    }
    return { expected: expected, valid: valid, cm: valid > 0 ? Math.round(total * 10) / 10 : null, complete: expected > 0 && valid === expected };
  }

  /**
   * 営業終了後の降雪を数える。
   * lastMs: 数える最後の正時（latestKnownHour）。直近の「15時」から lastMs まで。
   * 0時をまたぐときは前日15〜24時（eve）と 0時〜今（night）に分ける。15時以降なら eve だけ（今日15時〜今）。
   */
  function afterClosing(doc, live, stationId, lastMs) {
    if (lastMs == null) return null;
    var p = jst(lastMs);
    var closeMs = fromJst(p.y, p.m, p.d, CLOSING_HOUR);
    var crossesMidnight = p.h < CLOSING_HOUR; // 0〜14時台 → 前日15時から
    if (crossesMidnight) closeMs -= 24 * HOUR_MS;
    var midnightMs = fromJst(jst(closeMs).y, jst(closeMs).m, jst(closeMs).d, 24);
    var eveEnd = Math.min(lastMs, midnightMs);
    var eve = sumRange(doc, live, stationId, closeMs, eveEnd);
    var night = lastMs > midnightMs ? sumRange(doc, live, stationId, midnightMs, lastMs) : null;
    var expected = eve.expected + (night ? night.expected : 0);
    var valid = eve.valid + (night ? night.valid : 0);
    var cm = eve.cm == null && (!night || night.cm == null) ? null : Math.round(((eve.cm || 0) + (night ? night.cm || 0 : 0)) * 10) / 10;
    var cp = jst(closeMs);
    return {
      closeMs: closeMs,
      closeMd: cp.m + "/" + cp.d,
      closeHour: CLOSING_HOUR,
      lastMs: lastMs,
      lastHour: p.h === 0 ? 24 : p.h,
      lastIsNextDay: p.h === 0,
      closeIsToday: !crossesMidnight,
      eveToHour: eveEnd === midnightMs ? 24 : jst(eveEnd).h,
      eve: eve,
      night: night,
      total: { expected: expected, valid: valid, cm: cm, complete: expected > 0 && valid === expected },
    };
  }

  function bandOf(r) {
    // 必要時間の 3/4 以上そろっているときだけ値にする（欠けが多い帯は「—」）
    return r.expected > 0 && r.valid >= Math.ceil(r.expected * 0.75) ? r.cm : null;
  }

  /**
   * 前日（JST の暦日）の降雪。合計（1〜24時）、12〜18時、18〜24時、営業終了後の15〜24時。
   * nowMs の JST 日付の前日を使う。観測が足りない帯は null。
   */
  function prevDay(doc, live, stationId, nowMs) {
    var p = jst(nowMs);
    var dayStart = fromJst(p.y, p.m, p.d, 0) - 24 * HOUR_MS; // 前日 0 時
    var q = jst(dayStart);
    var at = function (h) {
      return dayStart + h * HOUR_MS;
    };
    var total = sumRange(doc, live, stationId, at(0), at(24));
    var b1218 = sumRange(doc, live, stationId, at(12), at(18));
    var b1518 = sumRange(doc, live, stationId, at(15), at(18));
    var b1824 = sumRange(doc, live, stationId, at(18), at(24));
    var b1524 = sumRange(doc, live, stationId, at(15), at(24));
    var out = {
      jst: q.y + "-" + pad(q.m) + "-" + pad(q.d),
      total: bandOf(total),
      h12_18: bandOf(b1218),
      h15_18: bandOf(b1518),
      h18_24: bandOf(b1824),
      h15_24: bandOf(b1524),
      totalHours: total.valid,
    };
    return out.total == null && out.h12_18 == null && out.h15_18 == null && out.h18_24 == null && out.h15_24 == null ? null : out;
  }

  /** ライブで取りに行く正時の一覧（古い順）。静的ファイルが新しければ空。 */
  function liveHoursNeeded(doc, nowMs, maxFiles) {
    var cap = maxFiles == null ? MAX_LIVE_FILES : maxFiles;
    var staticLast = hourlyLastMs(doc);
    var want = expectedLatestHour(nowMs);
    if (staticLast == null || want <= staticLast) return [];
    var out = [];
    for (var t = want; t > staticLast && out.length < cap; t -= HOUR_MS) out.unshift(t);
    return out;
  }

  /** 気象庁の毎正時ファイルから、対象観測点の snow1h だけ取り出す（有効値だけ。品質0）。 */
  function extractSnow1h(map, ids) {
    var out = {};
    if (!map || typeof map !== "object") return out;
    for (var i = 0; i < ids.length; i += 1) {
      var row = map[ids[i]];
      var pair = row && row.snow1h;
      if (Array.isArray(pair) && pair.length >= 2) {
        var q = pair[1] == null || pair[1] === "" ? null : Number(pair[1]);
        out[ids[i]] = q === 0 && num(pair[0]) != null ? pair[0] : null;
      }
    }
    return out;
  }

  function storage() {
    try {
      return typeof localStorage !== "undefined" ? localStorage : null;
    } catch (e) {
      return null;
    }
  }

  function cacheGet(hourMs) {
    var s = storage();
    if (!s) return null;
    try {
      var raw = s.getItem(CACHE_PREFIX + hourMs);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function cachePut(hourMs, data) {
    var s = storage();
    if (!s) return;
    try {
      s.setItem(CACHE_PREFIX + hourMs, JSON.stringify(data));
      var keys = [];
      for (var i = 0; i < s.length; i += 1) {
        var k = s.key(i);
        if (k && k.indexOf(CACHE_PREFIX) === 0) keys.push(k);
      }
      if (keys.length > CACHE_KEEP) {
        keys.sort();
        keys.slice(0, keys.length - CACHE_KEEP).forEach(function (k) {
          s.removeItem(k);
        });
      }
    } catch (e) {
      /* 容量不足などは無視 */
    }
  }

  function saveDataOn() {
    try {
      return !!(typeof navigator !== "undefined" && navigator.connection && navigator.connection.saveData);
    } catch (e) {
      return false;
    }
  }

  function fetchWithTimeout(fetchFn, url, ms) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms) : null;
    return fetchFn(url, ctl ? { signal: ctl.signal } : {}).then(
      function (r) {
        if (timer) clearTimeout(timer);
        return r;
      },
      function (e) {
        if (timer) clearTimeout(timer);
        throw e;
      }
    );
  }

  /**
   * 静的ファイルより新しい正時を取り、{ "<正時ms>": { 観測点: 値 } } を返す。
   * 取れなかった時間は入れない（その時間は欠測扱い）。失敗しても reject しない。
   */
  function fetchLive(doc, ids, nowMs, opts) {
    var o = opts || {};
    var fetchFn = o.fetchFn || (typeof fetch === "function" ? fetch.bind(typeof self !== "undefined" ? self : undefined) : null);
    var live = {};
    var hours = liveHoursNeeded(doc, nowMs, o.maxFiles);
    if (!fetchFn || !hours.length || saveDataOn() || o.disabled) return Promise.resolve(live);
    var tasks = hours.map(function (t) {
      var cached = o.noCache ? null : cacheGet(t);
      if (cached) {
        live[String(t)] = cached;
        return Promise.resolve();
      }
      return fetchWithTimeout(fetchFn, MAP_URL.replace("{stamp}", stampOf(t)), o.timeoutMs || LIVE_TIMEOUT_MS)
        .then(function (r) {
          return r && r.ok ? r.json() : null;
        })
        .then(function (map) {
          if (!map) return;
          var data = extractSnow1h(map, ids);
          live[String(t)] = data;
          if (!o.noCache) cachePut(t, data);
        })
        .catch(function () {});
    });
    return Promise.all(tasks).then(function () {
      return live;
    });
  }

  return {
    CLOSING_HOUR: CLOSING_HOUR,
    MAX_LIVE_FILES: MAX_LIVE_FILES,
    PUBLISH_LAG_MIN: PUBLISH_LAG_MIN,
    stampOf: stampOf,
    jst: jst,
    fromJst: fromJst,
    parseIsoHour: parseIsoHour,
    expectedLatestHour: expectedLatestHour,
    hourlyLastMs: hourlyLastMs,
    valueAt: valueAt,
    latestKnownHour: latestKnownHour,
    afterClosing: afterClosing,
    prevDay: prevDay,
    liveHoursNeeded: liveHoursNeeded,
    extractSnow1h: extractSnow1h,
    fetchLive: fetchLive,
  };
});
