/**
 * 「近くの実測」（気象庁アメダス）を日本語・英語ページで共通に扱うモジュール。
 * ブラウザでは window.AmedasNearby、Node では require で使える。
 *
 * 方針:
 *  - ブロック表示（render）は表示専用。powderScore・標高補正・降雪量には使わない。
 *  - 積雪深だけは depthObservation で「気象庁の積雪観測点より近い primary の実測」に置き換え可能
 *    （気象庁側が遠いときに、離れた観測点の値を使わないため）。入口はこの1関数に限る。
 *  - 有効値だけ出す。0cm と欠測（—）は区別する。
 *  - 距離15km以内かつベースとの標高差400m以内だけ「実測優先」（primary）。
 *    それ以外で usable なものは「参考」（reference）として注記つき。usable:false は出さない。
 *  - 全点休止の時期と、データが古いときは「いま」の値を出さない。
 *  - 出典は 気象庁ホームページ（アメダス）を加工したもの。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AmedasNearby = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var PRIMARY_MAX_KM = 15;
  var PRIMARY_MAX_ELEV_M = 400;
  var STALE_HOURS = 6;
  var MIN_YESTERDAY_HOURS = 18;
  var URLS = {
    links: "data/amedas-snow-links.json",
    latest: "data/amedas-snow-latest.json",
    recent: "data/amedas-snow-recent.json",
    hourly: "data/amedas-snow-hourly.json",
  };

  /** 営業終了後の降雪（毎時 snow1h の合計）。ブラウザでは先に scripts/amedas-windows.js を読み込む。 */
  var W =
    typeof module === "object" && module.exports
      ? require("./amedas-windows")
      : typeof self !== "undefined"
        ? self.AmedasWindows || null
        : null;
  var Fusion =
    typeof module === "object" && module.exports
      ? require("./lib/amedas-fusion")
      : typeof self !== "undefined"
        ? self.AmedasFusion || null
        : null;

  var state = { links: null, latest: null, recent: null, hourly: null, live: null };

  var STRINGS = {
    ja: {
      tag: "近くの実測",
      source: "アメダス（気象庁）",
      credit: "出典: 気象庁ホームページ（アメダス）を加工。パウダースコアと降雪量には使っていません。",
      h1: "1時間",
      h6: "6時間",
      h24: "24時間",
      snowfall: "降雪",
      afterTag: "営業終了後の降雪",
      afterHint: "気象庁の毎時の降雪量を合計（15時＝営業終了のおおよその時刻）",
      eveToday: function (to) {
        return "今日15–" + to + "時";
      },
      eve: "前日15–24時",
      night: function (h) {
        return "0–" + h + "時";
      },
      afterTotal: "合計",
      afterUntil: function (h) {
        return h + "時までの観測";
      },
      afterMissing: function (valid, expected) {
        return "欠測あり（" + valid + "/" + expected + "h）";
      },
      depth: "積雪",
      yesterday: "前日",
      today: "当日",
      todayUntil: function (h) {
        return h + "時まで";
      },
      partial: "欠測あり",
      none: "—",
      noneTitle: "実測なし（欠測・休止）",
      obs: "観測",
      stale: function (t) {
        return "実測の更新待ち（最終観測 " + t + "）";
      },
      suspended: "この観測点は現在、休止中か欠測です",
      refHead: "参考値",
      far: function (km) {
        return "観測点が遠い（約" + km + "km）";
      },
      elevGap: function (diff) {
        return "標高差が大きい（ベース比 " + diff + "m）";
      },
      refTail: "ため、このスキー場の実際とは差が出ます。",
      base: "ベース比",
      top: "トップ比",
      km: "km",
      m: "m",
      aria: "近くの実測",
    },
    en: {
      tag: "Nearby observation",
      source: "JMA AMeDAS",
      credit: "Source: Japan Meteorological Agency (AMeDAS), processed. Not used for the powder score or snowfall.",
      h1: "1h",
      h6: "6h",
      h24: "24h",
      snowfall: "Snowfall",
      afterTag: "Snow after closing",
      afterHint: "Sum of JMA hourly snowfall (15:00 = approximate lift closing time)",
      eveToday: function (to) {
        return "Today 15–" + to + "h";
      },
      eve: "Yest. 15–24h",
      night: function (h) {
        return "0–" + h + "h";
      },
      afterTotal: "Total",
      afterUntil: function (h) {
        return "observed to " + h + ":00";
      },
      afterMissing: function (valid, expected) {
        return "gaps (" + valid + "/" + expected + " h)";
      },
      depth: "Depth",
      yesterday: "Yesterday",
      today: "Today",
      todayUntil: function (h) {
        return "to " + h + ":00";
      },
      partial: "gaps",
      none: "—",
      noneTitle: "No observation (missing or station suspended)",
      obs: "obs.",
      stale: function (t) {
        return "Waiting for a fresh observation (last " + t + ")";
      },
      suspended: "This station is currently suspended or missing data",
      refHead: "Reference only:",
      far: function (km) {
        return "station is far (~" + km + " km)";
      },
      elevGap: function (diff) {
        return "large elevation gap (" + diff + " m vs base)";
      },
      refTail: " so it may differ from conditions at this resort.",
      base: "vs base",
      top: "vs top",
      km: "km",
      m: "m",
      aria: "Nearby observation",
    },
  };

  function num(v) {
    return typeof v === "number" && isFinite(v) ? v : null;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function signed(n) {
    return (n > 0 ? "+" : n < 0 ? "−" : "±") + Math.abs(n);
  }

  function round1(n) {
    return Math.round(n * 10) / 10;
  }

  function classify(link) {
    if (!link || link.usable !== true) return null;
    var d = num(link.dist_km);
    if (d == null) return null;
    var e = num(link.elev_diff_base_m);
    if (d <= PRIMARY_MAX_KM && e != null && Math.abs(e) <= PRIMARY_MAX_ELEV_M) return "primary";
    return "reference";
  }

  function splitJst(iso) {
    var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso || ""));
    if (!m) return null;
    return { md: parseInt(m[2], 10) + "/" + parseInt(m[3], 10), hm: m[4] + ":" + m[5] };
  }

  function isActive(latest) {
    return !!(latest && latest.status === "ok" && latest.active_station_count > 0 && latest.stations);
  }

  function buildInfo(resortId, data, nowMs) {
    var links = data && data.links && data.links.links;
    var latest = data && data.latest;
    if (!links || !isActive(latest)) return null;
    var link = links[String(resortId)];
    var tier = classify(link);
    if (!tier) return null;
    var st = latest.stations[link.station_id];
    if (!st) return null;
    var obsMs = Date.parse(latest.observed_at);
    var stale = !isFinite(obsMs) || nowMs - obsMs > STALE_HOURS * 3600000;
    var obs = splitJst(latest.observed_at);
    var out = {
      tier: tier,
      stationId: String(link.station_id),
      stationName: link.station_name || st.name || String(link.station_id),
      stationNameEn: typeof link.station_name_en === "string" && link.station_name_en ? link.station_name_en : null,
      altM: num(link.station_alt_m),
      distKm: num(link.dist_km),
      elevDiffBase: num(link.elev_diff_base_m),
      elevDiffTop: num(link.elev_diff_top_m),
      observedAt: latest.observed_at,
      observedMd: obs ? obs.md : "",
      observedHm: obs ? obs.hm : "",
      stale: stale,
      snow1h: num(st.snow1h),
      snow6h: num(st.snow6h),
      snow24h: num(st.snow24h),
      depthCm: num(st.snow),
      yesterday: null,
      today: null,
    };
    out.empty =
      out.snow1h == null && out.snow6h == null && out.snow24h == null && out.depthCm == null;
    var rec = data.recent;
    if (rec && rec.days && rec.observed_at === latest.observed_at) {
      var y = rec.days[rec.yesterday_date];
      var ys = y && y.stations ? y.stations[out.stationId] : null;
      if (ys && num(ys.snowfall_cm) != null && num(ys.hours_n) != null && ys.hours_n >= MIN_YESTERDAY_HOURS) {
        out.yesterday = { cm: round1(ys.snowfall_cm), hours: ys.hours_n, partial: ys.hours_n < 24 };
      }
      var t = rec.days[rec.today_date];
      var ts = t && t.stations ? t.stations[out.stationId] : null;
      if (ts && num(ts.snowfall_cm) != null && num(ts.hours_n) != null && ts.hours_n > 0) {
        out.today = { cm: round1(ts.snowfall_cm), hours: ts.hours_n, untilHour: num(rec.observed_slot_hour) };
      }
    }
    out.after = null;
    if (W && data.hourly) {
      var lastMs = W.latestKnownHour(data.hourly, data.live);
      if (lastMs != null && nowMs - lastMs <= STALE_HOURS * 3600000) {
        var a = W.afterClosing(data.hourly, data.live, out.stationId, lastMs);
        if (a && a.total.cm != null) out.after = a;
      }
    }
    return out;
  }

  function fmtCm(v) {
    return v == null ? null : String(round1(v));
  }

  function cell(S, label, value, extra, titleExtra) {
    var has = value != null;
    var title = has ? "" : ' title="' + esc(S.noneTitle) + '"';
    if (has && titleExtra) title = ' title="' + esc(titleExtra) + '"';
    return (
      '<div class="amedas-cell' +
      (has ? "" : " amedas-cell--na") +
      '"' +
      title +
      '><span class="amedas-cell__k">' +
      esc(label) +
      '</span><span class="amedas-cell__v">' +
      (has ? esc(value) + '<small>cm</small>' : esc(S.none)) +
      "</span>" +
      (extra ? '<span class="amedas-cell__x">' + esc(extra) + "</span>" : "") +
      "</div>"
    );
  }

  /** 営業終了後（15時〜）の降雪。前日15〜24時／0時〜今／合計。 */
  function renderAfter(info, S) {
    var a = info.after;
    if (!a) return "";
    var t = a.total;
    var cells = "";
    cells += cell(S, a.closeIsToday ? S.eveToday(a.eveToHour) : S.eve, fmtCm(a.eve.cm), a.eve.complete ? "" : S.afterMissing(a.eve.valid, a.eve.expected));
    if (a.night) {
      cells += cell(S, S.night(a.lastHour), fmtCm(a.night.cm), a.night.complete ? "" : S.afterMissing(a.night.valid, a.night.expected));
    }
    cells += cell(S, S.afterTotal, fmtCm(t.cm), "");
    var cols = a.night ? 3 : 2;
    return (
      '<div class="amedas-after" data-amedas-after="' +
      esc(String(t.cm)) +
      '" title="' +
      esc(S.afterHint) +
      '"><div class="amedas-after__head"><span class="amedas-after__tag">' +
      esc(S.afterTag) +
      '</span><span class="amedas-after__until">' +
      esc(S.afterUntil(a.lastHour)) +
      '</span></div><div class="amedas-after__grid" style="grid-template-columns:repeat(' +
      cols +
      ',minmax(0,1fr))">' +
      cells +
      "</div></div>"
    );
  }

  function render(info, lang) {
    if (!info) return "";
    var S = STRINGS[lang === "en" ? "en" : "ja"];
    var nm = lang === "en" && info.stationNameEn ? info.stationNameEn : info.stationName;
    var where =
      esc(nm) +
      (info.altM != null ? " " + info.altM + S.m : "") +
      " · " +
      (info.distKm != null ? round1(info.distKm) + S.km : "");
    var whereTitle =
      nm +
      (nm !== info.stationName ? " / " + info.stationName : "") +
      " (" +
      info.stationId +
      ")" +
      (info.altM != null ? " " + info.altM + S.m : "") +
      (info.distKm != null ? " / " + round1(info.distKm) + S.km : "") +
      (info.elevDiffBase != null ? " / " + S.base + " " + signed(info.elevDiffBase) + S.m : "") +
      (info.elevDiffTop != null ? " / " + S.top + " " + signed(info.elevDiffTop) + S.m : "");
    var timeTxt = info.observedMd + " " + info.observedHm;
    var head =
      '<div class="amedas-nearby__head"><span class="amedas-nearby__tag">' +
      esc(S.tag) +
      '</span><span class="amedas-nearby__where" title="' +
      esc(whereTitle) +
      '">' +
      where +
      '</span><span class="amedas-nearby__time">' +
      esc(timeTxt) +
      " " +
      esc(S.obs) +
      "</span></div>";
    var open =
      '<div class="amedas-nearby amedas-nearby--' +
      info.tier +
      (info.stale ? " amedas-nearby--stale" : "") +
      '" data-amedas-station="' +
      esc(info.stationId) +
      '" data-amedas-tier="' +
      info.tier +
      '" role="group" aria-label="' +
      esc(S.aria) +
      '">';
    var afterHtml = renderAfter(info, S);
    if (info.stale) {
      return open + head + afterHtml + '<div class="amedas-nearby__note">' + esc(S.stale(timeTxt)) + "</div></div>";
    }
    if (info.empty) {
      return open + head + afterHtml + '<div class="amedas-nearby__note">' + esc(S.suspended) + "</div></div>";
    }
    var y = info.yesterday;
    var t = info.today;
    var cells =
      cell(S, S.snowfall + " " + S.h1, fmtCm(info.snow1h)) +
      cell(S, S.snowfall + " " + S.h6, fmtCm(info.snow6h)) +
      cell(S, S.snowfall + " " + S.h24, fmtCm(info.snow24h)) +
      cell(S, S.depth, fmtCm(info.depthCm)) +
      cell(S, S.yesterday, y ? fmtCm(y.cm) : null, y && y.partial ? S.partial : "") +
      cell(S, S.today, t ? fmtCm(t.cm) : null, t && t.untilHour != null ? S.todayUntil(t.untilHour) : "");
    var note = "";
    if (info.tier === "reference") {
      var reasons = [];
      if (info.distKm != null && info.distKm > PRIMARY_MAX_KM) reasons.push(S.far(round1(info.distKm)));
      if (info.elevDiffBase != null && Math.abs(info.elevDiffBase) > PRIMARY_MAX_ELEV_M)
        reasons.push(S.elevGap(signed(info.elevDiffBase)));
      note =
        '<div class="amedas-nearby__note"><strong>' +
        esc(S.refHead) +
        "</strong> " +
        esc(reasons.join(lang === "en" ? ", " : "・")) +
        (lang === "en" ? "," : "") +
        esc(S.refTail) +
        "</div>";
    }
    return (
      open +
      head +
      afterHtml +
      '<div class="amedas-nearby__grid">' +
      cells +
      "</div>" +
      note +
      '<div class="amedas-nearby__credit">' +
      esc(S.credit) +
      "</div></div>"
    );
  }

  function regionYesterdayMax(resortIds, data, nowMs) {
    var max = null;
    for (var i = 0; i < resortIds.length; i += 1) {
      var info = buildInfo(resortIds[i], data, nowMs);
      if (!info || info.tier !== "primary" || info.stale || !info.yesterday) continue;
      if (max == null || info.yesterday.cm > max) max = info.yesterday.cm;
    }
    return max == null ? null : Math.round(max);
  }

  /**
   * 積雪深の「実測」としてページが使える観測点（primary かつ最新、積雪が有効値）。
   * 気象庁の積雪観測点（jma-snow.json）の方が遠い・無い・古いときに、近い実測へ置き換えるための入口。
   * 戻り値は jma-snow.json の1件と同じ形（depth_cm / depth_max_today_cm / station_elev_m …）。
   * 該当しなければ null（全点休止・古い・参考止まり・積雪が欠測）。
   */
  function depthObservation(resortId, data, nowMs) {
    var info = buildInfo(resortId, data, nowMs);
    if (!info || info.tier !== "primary" || info.stale || info.depthCm == null) return null;
    var dayMax = null;
    var rec = data.recent;
    if (rec && rec.days && rec.observed_at === data.latest.observed_at) {
      var t = rec.days[rec.today_date];
      var ts = t && t.stations ? t.stations[info.stationId] : null;
      if (ts && num(ts.snow_max_cm) != null && num(ts.hours_n) != null && ts.hours_n > 0) dayMax = ts.snow_max_cm;
    }
    var link = data.links.links[String(resortId)];
    return {
      source: "amedas",
      depth_cm: info.depthCm,
      depth_max_today_cm: dayMax,
      station_name: info.stationName,
      station_name_en: info.stationNameEn,
      station_no: info.stationId,
      station_elev_m: info.altM,
      observed_at: info.observedAt,
      depth_max_observed_at: dayMax != null ? info.observedAt : null,
      dist_km: info.distKm,
      elev_diff_m: link && num(link.elev_diff_base_m) != null ? Math.abs(link.elev_diff_base_m) : null,
    };
  }

  /**
   * 営業終了後（前日15時〜今）の降雪の合計。並べ替えと「観測→これから」の1行表示用。
   * primary / reference のどちらでも返し、tier で区別する。無い・古い・欠測だけなら null。
   */
  function afterTotal(resortId, data, nowMs) {
    var info = buildInfo(resortId, data, nowMs);
    if (!info || !info.after || info.after.total.cm == null) return null;
    var a = info.after;
    return {
      cm: a.total.cm,
      tier: info.tier,
      lastHour: a.lastHour,
      closeIsToday: a.closeIsToday,
      complete: a.total.complete,
      stationId: info.stationId,
    };
  }

  /**
   * 前日（JST の暦日）の観測降雪。合計・12–18時・18–24時・15–24時。
   * 画面の「前日」表示に使う（気象庁の降水・気温からの推計が空のときの置き換え）。
   */
  function prevDay(resortId, data, nowMs) {
    if (!W || !data || !data.hourly) return null;
    var linksDoc = data.links && data.links.links ? data.links.links : null;
    var cands =
      Fusion && linksDoc ? Fusion.stationCandidates(String(resortId), linksDoc) : [];
    var r = null;
    var tier = null;
    var primaryId = null;
    if (cands.length > 0) {
      r = Fusion.fusePrevDay(data.hourly, data.live, cands, nowMs, { prevDayFn: W.prevDay });
      tier = classify(cands[0]);
      primaryId = String(cands[0].station_id);
    } else {
      var info = buildInfo(resortId, data, nowMs);
      if (!info) return null;
      r = W.prevDay(data.hourly, data.live, info.stationId, nowMs);
      tier = info.tier;
      primaryId = info.stationId;
    }
    if (!r) return null;
    r.tier = tier;
    r.stationId = primaryId;
    return r;
  }

  var STYLE_ID = "amedas-nearby-style";
  var CSS =
    ".amedas-nearby{margin:6px 0 4px;padding:6px 8px;border-radius:8px;background:rgba(77,217,196,.06);border:1px solid rgba(77,217,196,.22);font-size:11px;color:var(--text-dim,#8aa0b8);line-height:1.35}" +
    ".amedas-nearby--reference{background:rgba(255,255,255,.03);border-color:rgba(125,170,210,.18)}" +
    ".amedas-nearby--stale{opacity:.8}" +
    ".amedas-nearby__head{display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;margin-bottom:4px}" +
    ".amedas-nearby__tag{font-weight:700;color:var(--accent,#4dd9c4)}" +
    ".amedas-nearby--reference .amedas-nearby__tag{color:var(--text,#e8edf3)}" +
    ".amedas-nearby__where{color:var(--text,#e8edf3)}" +
    ".amedas-nearby__time{margin-left:auto;font-family:'Space Mono',monospace;font-size:11px}" +
    ".amedas-after{margin:0 0 5px;padding:4px 6px;border-radius:6px;background:rgba(77,217,196,.1)}" +
    ".amedas-after__head{display:flex;flex-wrap:wrap;gap:2px 8px;align-items:baseline;margin-bottom:3px}" +
    ".amedas-after__tag{font-weight:700;color:var(--text,#e8edf3)}" +
    ".amedas-after__until{margin-left:auto;font-size:11px}" +
    ".amedas-after__grid{display:grid;gap:4px}" +
    ".amedas-nearby__grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}" +
    ".amedas-cell{padding:3px 6px;border-radius:6px;background:rgba(255,255,255,.04);min-width:0}" +
    ".amedas-cell__k{display:block;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}" +
    ".amedas-cell__v{display:block;font-family:'Space Mono',monospace;font-size:14px;color:var(--text,#e8edf3)}" +
    ".amedas-cell__v small{font-size:11px;margin-left:1px;color:var(--text-dim,#8aa0b8)}" +
    ".amedas-cell--na .amedas-cell__v{color:var(--text-dim,#8aa0b8)}" +
    ".amedas-cell__x{display:block;font-size:11px;opacity:.9}" +
    ".amedas-nearby__note{margin-top:4px;font-size:11px}" +
    ".amedas-nearby__note strong{color:var(--accent2,#f5a623)}" +
    ".amedas-nearby__credit{margin-top:4px;font-size:11px;opacity:.8}";

  function ensureStyles(doc) {
    var d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || d.getElementById(STYLE_ID)) return;
    var el = d.createElement("style");
    el.id = STYLE_ID;
    el.textContent = CSS;
    (d.head || d.documentElement).appendChild(el);
  }

  function fetchJson(url, fetchFn) {
    return fetchFn(url, { cache: "no-cache" })
      .then(function (r) {
        return r.ok ? r.json() : null;
      })
      .catch(function () {
        return null;
      });
  }

  /** 3ファイルを読む。どれかが無くても画面は壊さない（読めたものだけ入れる）。 */
  function load(fetchFn) {
    var f =
      fetchFn ||
      (typeof fetch === "function"
        ? function (url, opts) {
            return fetch(url, opts);
          }
        : null);
    if (!f) return Promise.resolve(false);
    return Promise.all([
      fetchJson(URLS.links, f),
      fetchJson(URLS.latest, f),
      fetchJson(URLS.recent, f),
      fetchJson(URLS.hourly, f),
    ]).then(function (arr) {
      state.links = arr[0] && arr[0].links ? arr[0] : null;
      state.latest = arr[1] && arr[1].stations ? arr[1] : null;
      state.recent = arr[2] && arr[2].days ? arr[2] : null;
      state.hourly = arr[3] && arr[3].stations ? arr[3] : null;
      state.live = null;
      return !!(state.links && state.latest);
    });
  }

  /** スキー場に紐づく観測点の番号（重複なし）。 */
  function stationIdsInUse() {
    var seen = {};
    var out = [];
    var links = state.links && state.links.links;
    if (!links) return out;
    Object.keys(links).forEach(function (k) {
      var l = links[k];
      if (l && l.usable === true && l.station_id != null && !seen[l.station_id]) {
        seen[l.station_id] = true;
        out.push(String(l.station_id));
      }
    });
    return out;
  }

  /**
   * 静的ファイルより新しい正時があるときだけ、気象庁の毎正時ファイルを取って営業終了後の降雪を最新にする。
   * 画面を作り直す価値があるとき（新しい時間が入ったとき）だけ true。失敗しても reject しない。
   * 呼び出し側は表示が落ち着いてから（アイドル時）に1回呼ぶ。ポーリングはしない。
   */
  function refreshLive(nowMs, opts) {
    if (!W || !state.hourly) return Promise.resolve(false);
    var now = nowMs == null ? Date.now() : nowMs;
    return W.fetchLive(state.hourly, stationIdsInUse(), now, opts).then(function (live) {
      var keys = Object.keys(live || {});
      if (!keys.length) return false;
      state.live = live;
      return true;
    });
  }

  function setData(d) {
    state = {
      links: d.links || null,
      latest: d.latest || null,
      recent: d.recent || null,
      hourly: d.hourly || null,
      live: d.live || null,
    };
  }

  function forResort(resortId, nowMs) {
    return buildInfo(resortId, state, nowMs == null ? Date.now() : nowMs);
  }

  function renderFor(resortId, lang, nowMs) {
    return render(forResort(resortId, nowMs), lang);
  }

  function depthObservationFor(resortId, nowMs) {
    return depthObservation(resortId, state, nowMs == null ? Date.now() : nowMs);
  }

  function afterTotalFor(resortId, nowMs) {
    return afterTotal(resortId, state, nowMs == null ? Date.now() : nowMs);
  }

  function prevDayFor(resortId, nowMs) {
    return prevDay(resortId, state, nowMs == null ? Date.now() : nowMs);
  }

  function yesterdayMaxFor(resortIds, nowMs) {
    return regionYesterdayMax(resortIds, state, nowMs == null ? Date.now() : nowMs);
  }

  return {
    PRIMARY_MAX_KM: PRIMARY_MAX_KM,
    PRIMARY_MAX_ELEV_M: PRIMARY_MAX_ELEV_M,
    STALE_HOURS: STALE_HOURS,
    MIN_YESTERDAY_HOURS: MIN_YESTERDAY_HOURS,
    URLS: URLS,
    classify: classify,
    buildInfo: buildInfo,
    render: render,
    regionYesterdayMax: regionYesterdayMax,
    depthObservation: depthObservation,
    depthObservationFor: depthObservationFor,
    ensureStyles: ensureStyles,
    load: load,
    refreshLive: refreshLive,
    setData: setData,
    forResort: forResort,
    renderFor: renderFor,
    yesterdayMaxFor: yesterdayMaxFor,
    afterTotal: afterTotal,
    afterTotalFor: afterTotalFor,
    prevDay: prevDay,
    prevDayFor: prevDayFor,
  };
});
