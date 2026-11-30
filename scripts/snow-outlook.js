/**
 * 「観測 → これから」の1行表示（日本語・英語ページ共通）。ブラウザでは window.SnowOutlook、Node では require。
 *
 *   観測  前日15時〜4時 5.5cm  →  これから  今〜15時 3cm ／ 夜〜翌6時 8cm
 *
 * 観測: アメダスの毎時降雪の合計（営業終了後の降雪。AmedasNearby.afterTotalFor）。
 * これから: 予報の毎時降雪（ページが持つ補正済みの日別降雪量に合わせて比例配分）。今〜15時は滑っている時間の降雪、
 *           夜〜翌6時は営業終了後に積もる分（翌朝の新雪）。15時を過ぎていれば夜〜翌6時だけ。
 * 表示専用。パウダースコア・降雪量・並べ替えの降雪量には使わない。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SnowOutlook = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var CLOSING_HOUR = 15;
  var MORNING_HOUR = 6;
  var JST_MS = 9 * 3600000;

  function num(v) {
    return typeof v === "number" && isFinite(v) ? v : null;
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function jstHour(nowMs) {
    return new Date(nowMs + JST_MS).getUTCHours();
  }

  /**
   * ある日の24時間の降雪（cm）。snowMm はその日を含む毎時の降雪（mm 相当・全期間の配列）、dayIdx は日の番号。
   * adjustedCm があれば、その日の合計に合うよう比例配分（画面の日別降雪量と数字を揃える）。
   */
  function hourlyCm(snowMm, dayIdx, adjustedCm) {
    if (!Array.isArray(snowMm) || dayIdx == null || dayIdx < 0) return null;
    var base = dayIdx * 24;
    if (base + 24 > snowMm.length) return null;
    var out = [];
    var totalMm = 0;
    for (var i = 0; i < 24; i += 1) {
      var v = num(snowMm[base + i]) || 0;
      out.push(v);
      totalMm += v;
    }
    var scale = totalMm > 0 && num(adjustedCm) != null && adjustedCm >= 0 ? (adjustedCm * 10) / totalMm : 1;
    return out.map(function (mm) {
      return (mm * scale) / 10;
    });
  }

  function sum(arr, from, to) {
    var s = 0;
    for (var i = from; i < to && i < arr.length; i += 1) s += arr[i] || 0;
    return s;
  }

  /**
   * これから降る量。hour は JST の現在の時（0〜23）。
   *  untilClose: 今〜15時（15時以降は null）
   *  overnight: 15時（または今）〜翌6時。翌日の予報が無いときは 24時まで（toHour=24）。
   */
  function upcoming(todayCm, nextCm, hour) {
    if (!Array.isArray(todayCm) || todayCm.length < 24 || num(hour) == null) return null;
    var h = Math.max(0, Math.min(23, Math.floor(hour)));
    var untilClose = h < CLOSING_HOUR ? sum(todayCm, h, CLOSING_HOUR) : null;
    var from = Math.max(h, CLOSING_HOUR);
    var overnight = sum(todayCm, from, 24);
    var toHour = 24;
    if (Array.isArray(nextCm) && nextCm.length >= 24) {
      overnight += sum(nextCm, 0, MORNING_HOUR);
      toHour = MORNING_HOUR;
    }
    return { untilClose: untilClose, overnight: overnight, toHour: toHour, fromHour: h };
  }

  function fmt(v) {
    var n = Math.round(v * 10) / 10;
    return Math.abs(n) >= 10 ? String(Math.round(n)) : String(n);
  }

  var S = {
    ja: {
      obs: "観測",
      fc: "これから",
      since: function (today, h) {
        return (today ? "今日" : "前日") + "15時〜" + h + "時";
      },
      untilClose: "今〜15時",
      overnight: function (to) {
        return "夜〜" + (to === 24 ? "24時" : "翌" + to + "時");
      },
      ref: "参考",
      refTitle: "観測点が遠い、または標高差が大きいため参考値です",
      fcTitle: "予報（Open-Meteo）から。観測ではありません",
      obsTitle: "気象庁アメダスの毎時降雪の合計",
      gaps: "欠測あり",
      cm: "cm",
    },
    en: {
      obs: "Observed",
      fc: "Forecast",
      since: function (today, h) {
        return (today ? "since 15:00" : "since 15:00 yesterday") + ", to " + h + ":00";
      },
      untilClose: "now–15:00",
      overnight: function (to) {
        return "night–" + (to === 24 ? "24:00" : to + ":00 next day");
      },
      ref: "reference",
      refTitle: "Station is far or at a different elevation, so treat as reference only",
      fcTitle: "From the forecast (Open-Meteo), not an observation",
      obsTitle: "Sum of JMA AMeDAS hourly snowfall",
      gaps: "gaps",
      cm: "cm",
    },
  };

  /**
   * obs: { cm, tier, lastHour, closeIsToday, complete } または null
   * up:  upcoming() の結果 または null
   */
  function nowLine(obs, up, lang) {
    var L = S[lang === "en" ? "en" : "ja"];
    if (!obs && !up) return "";
    var parts = "";
    if (obs && num(obs.cm) != null) {
      parts +=
        '<span class="pw-now__grp" title="' +
        esc(L.obsTitle) +
        '"><span class="pw-now__k">' +
        esc(L.obs) +
        "</span> " +
        esc(L.since(!!obs.closeIsToday, obs.lastHour)) +
        ' <strong class="pw-now__v" data-now-obs="' +
        esc(String(obs.cm)) +
        '">' +
        esc(fmt(obs.cm)) +
        "</strong>" +
        esc(L.cm) +
        (obs.complete === false ? ' <span class="pw-now__tag">' + esc(L.gaps) + "</span>" : "") +
        (obs.tier === "reference" ? ' <span class="pw-now__tag pw-now__tag--ref" title="' + esc(L.refTitle) + '">' + esc(L.ref) + "</span>" : "") +
        "</span>";
    }
    if (up) {
      var fc = "";
      if (up.untilClose != null) {
        fc +=
          '<span class="pw-now__item">' +
          esc(L.untilClose) +
          ' <strong class="pw-now__v" data-now-until="' +
          esc(String(Math.round(up.untilClose * 10) / 10)) +
          '">' +
          esc(fmt(up.untilClose)) +
          "</strong>" +
          esc(L.cm) +
          "</span>";
      }
      fc +=
        '<span class="pw-now__item">' +
        esc(L.overnight(up.toHour)) +
        ' <strong class="pw-now__v" data-now-night="' +
        esc(String(Math.round(up.overnight * 10) / 10)) +
        '">' +
        esc(fmt(up.overnight)) +
        "</strong>" +
        esc(L.cm) +
        "</span>";
      parts +=
        (parts ? '<span class="pw-now__arrow" aria-hidden="true">→</span>' : "") +
        '<span class="pw-now__grp" title="' +
        esc(L.fcTitle) +
        '"><span class="pw-now__k pw-now__k--fc">' +
        esc(L.fc) +
        "</span> " +
        fc +
        "</span>";
    }
    return '<div class="pw-now" data-pw-now="1">' + parts + "</div>";
  }

  var STYLE_ID = "snow-outlook-style";
  var CSS =
    ".pw-now{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px;margin:6px 0 4px;padding:5px 8px;border-radius:8px;background:rgba(255,255,255,.05);border:1px solid rgba(125,170,210,.2);font-size:12px;line-height:1.4;color:var(--text,#e8edf3)}" +
    ".pw-now__grp{display:inline-flex;flex-wrap:wrap;align-items:baseline;gap:2px 8px}" +
    ".pw-now__k{font-weight:700;color:var(--accent,#4dd9c4)}" +
    ".pw-now__k--fc{color:var(--accent2,#f5a623)}" +
    ".pw-now__v{font-family:'Space Mono',monospace;font-size:14px}" +
    ".pw-now__arrow{color:var(--text-dim,#8aa0b8)}" +
    ".pw-now__tag{font-size:11px;padding:0 4px;border-radius:4px;background:rgba(255,255,255,.08);color:var(--text-dim,#8aa0b8)}" +
    ".pw-now__tag--ref{color:var(--accent2,#f5a623)}" +
    ".pw-now__item{white-space:nowrap}";

  function ensureStyles(doc) {
    var d = doc || (typeof document !== "undefined" ? document : null);
    if (!d || d.getElementById(STYLE_ID)) return;
    var el = d.createElement("style");
    el.id = STYLE_ID;
    el.textContent = CSS;
    (d.head || d.documentElement).appendChild(el);
  }

  /**
   * 前日の時間帯棒用。営業終了後（15–18 / 18–24）を優先し、古い推計（12–18 / 18–24）は予備。
   * pd: getPrevDayDisplayForResort の戻り値。
   */
  function prevBands(pd, lang, dayOffset) {
    if (!pd) return null;
    var en = lang === "en";
    var kind = pd.sourceKind || "";
    if (kind === "amedas" || kind === "forecast") {
      if (pd.h15_18 == null && pd.h18_24 == null) return null;
      var tag =
        dayOffset === 0
          ? kind === "amedas"
            ? en
              ? "AMeDAS"
              : "アメダス"
            : en
              ? "JMA"
              : "気象庁"
          : en
            ? "D-1"
            : "D-1予測";
      return {
        a: pd.h15_18,
        b: pd.h18_24,
        labels: en
          ? ["Prev 15–18 (" + tag + ")", "Prev 18–24 (" + tag + ")"]
          : ["前日15–18時（" + tag + "）", "前日18–24時（" + tag + "）"],
        missing: [pd.h15_18 == null, pd.h18_24 == null],
        window: "15-24",
      };
    }
    if (pd.h12_18 == null && pd.h18_24 == null) return null;
    var tag2 = dayOffset === 0 ? (en ? "JMA" : "気象庁") : en ? "D-1" : "D-1予測";
    return {
      a: pd.h12_18,
      b: pd.h18_24,
      labels: en
        ? ["Prev 12–18 (" + tag2 + ")", "Prev 18–24 (" + tag2 + ")"]
        : ["前日12–18時（" + tag2 + "）", "前日18–24時（" + tag2 + "）"],
      missing: [pd.h12_18 == null, pd.h18_24 == null],
      window: "12-24",
    };
  }

  return {
    CLOSING_HOUR: CLOSING_HOUR,
    MORNING_HOUR: MORNING_HOUR,
    jstHour: jstHour,
    hourlyCm: hourlyCm,
    upcoming: upcoming,
    nowLine: nowLine,
    prevBands: prevBands,
    ensureStyles: ensureStyles,
  };
});
