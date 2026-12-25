/**
 * Map focus / popup — readable snowfall bars + hourly temp chart (JA/EN).
 */
(function (global) {
  "use strict";

  var STRONG_WIND_MS = 10;
  var DAY_BAND_START = 2;
  var BAR_MAX_PX = 64;
  var WindBandsDisplayRef =
    typeof require === "function"
      ? (function () {
          try {
            return require("./wind-bands-display.js");
          } catch (e) {
            return null;
          }
        })()
      : null;

  function kmhToMs(kmh) {
    if (kmh == null || !isFinite(kmh)) return null;
    return Math.round((Number(kmh) / 3.6) * 10) / 10;
  }

  function segmentSnowCm(seg) {
    if (!seg) return 0;
    if (seg.snowCm != null && Number.isFinite(seg.snowCm)) return seg.snowCm;
    return Number(seg.snowMm) || 0;
  }

  function isObsSegmentLabel(label) {
    return /（アメダス）|（気象庁）|\(AMeDAS\)|\(JMA\)/i.test(String(label || ""));
  }

  function isMorningSegmentLabel(label) {
    return /6-10|6–10|6 to 10/i.test(String(label || ""));
  }

  function windMsForSegment(daily, targetDayOffset, segIndex, totalSegs, WBD) {
    if (segIndex < DAY_BAND_START) return null;
    var bands = WBD || global.WindBandsDisplay || WindBandsDisplayRef;
    if (!bands || !bands.bandForSegmentIndex) return null;
    var band = bands.bandForSegmentIndex(
      daily,
      targetDayOffset,
      segIndex,
      totalSegs,
    );
    if (!band || band.wind_speed_10m_max == null) return null;
    return kmhToMs(band.wind_speed_10m_max);
  }

  function buildYesterdayObsSegments(prevBandsFn, jpdPop, isJa) {
    var lang = isJa ? "ja" : "en";
    var bandPack = prevBandsFn ? prevBandsFn(jpdPop, lang, -1) : null;
    if (!bandPack) return [];
    return [
      {
        labelKey: bandPack.labels[0],
        snowCm: bandPack.a || 0,
        rainMm: 0,
        missing: !!bandPack.missing[0],
      },
      {
        labelKey: bandPack.labels[1],
        snowCm: bandPack.b || 0,
        rainMm: 0,
        missing: !!bandPack.missing[1],
      },
    ];
  }

  function buildForecastSegments(params) {
    var daily = params.daily;
    var targetDayOffset = params.targetDayOffset;
    var getDayIndex = params.getDayIndex;
    var jpdPop = params.jpdPop;
    var prevBandsFn = params.prevBandsFn;
    var isJa = params.isJa;
    var phase = params.getHourlyPhaseArrays
      ? params.getHourlyPhaseArrays(daily, params.resort)
      : null;
    var snowArr =
      (phase && phase.snowMm) || daily.hourly_snowfall;
    var rainArr = (phase && phase.rainMm) || daily.hourly_rain || [];
    if (!Array.isArray(snowArr)) return [];
    var dayIdx = getDayIndex(daily, targetDayOffset);
    if (dayIdx == null || dayIdx < 0) return [];
    var segments = [];
    var lang = isJa ? "ja" : "en";
    var bandPack = prevBandsFn ? prevBandsFn(jpdPop, lang, targetDayOffset) : null;
    if (bandPack) {
      segments.push({
        labelKey: bandPack.labels[0],
        snowCm: bandPack.a || 0,
        rainMm: 0,
        missing: !!bandPack.missing[0],
      });
      segments.push({
        labelKey: bandPack.labels[1],
        snowCm: bandPack.b || 0,
        rainMm: 0,
        missing: !!bandPack.missing[1],
      });
    } else {
      segments.push({
        labelKey: isJa
          ? "前日15–18時（アメダス）"
          : "Prev 15–18 (AMeDAS)",
        snowMm: 0,
        rainMm: 0,
        missing: true,
      });
      segments.push({
        labelKey: isJa
          ? "前日18–24時（アメダス）"
          : "Prev 18–24 (AMeDAS)",
        snowMm: 0,
        rainMm: 0,
        missing: true,
      });
    }
    function seg(labelKey, from, to) {
      var snowMm = 0;
      var rainMm = 0;
      for (var i = from; i < to && i < snowArr.length; i++) {
        snowMm += snowArr[i] || 0;
        rainMm += rainArr[i] || 0;
      }
      segments.push({ labelKey: labelKey, snowMm: snowMm, rainMm: rainMm });
    }
    var baseDay = dayIdx * 24;
    seg(isJa ? "0-5時" : "0–5", baseDay, baseDay + 5);
    seg(isJa ? "6-10時" : "6–10", baseDay + 5, baseDay + 10);
    seg(isJa ? "11-15時" : "11–15", baseDay + 10, baseDay + 15);
    seg(isJa ? "16-20時" : "16–20", baseDay + 15, baseDay + 20);
    seg(isJa ? "21-24時" : "21–24", baseDay + 20, baseDay + 24);
    if (dayIdx + 1 < snowArr.length / 24) {
      var baseNext = (dayIdx + 1) * 24;
      seg(isJa ? "翌朝0-5" : "Next 0–5", baseNext, baseNext + 5);
    } else {
      segments.push({
        labelKey: isJa ? "翌朝0-5" : "Next 0–5",
        snowMm: 0,
        rainMm: 0,
      });
    }
    return segments;
  }

  function renderSnowCard(segments, opts) {
    opts = opts || {};
    if (!segments || !segments.length) return "";
    var isJa = opts.isJa !== false;
    var daily = opts.daily;
    var targetDayOffset = opts.targetDayOffset;
    var fillFn = opts.precipBarFillStyle;
    var legendHtml = opts.legendHtml || "";
    var WBD = opts.WindBandsDisplay;
    var cols = segments.length;
    var maxCm = Math.max(
      0.1,
      ...segments.map(function (s) {
        var sc = segmentSnowCm(s);
        return Math.max(sc, sc + (s.rainMm || 0) / 10);
      }),
    );
    var titleSnow = isJa ? "時間帯別の降雪" : "Snow by time band";
    var subWind = isJa
      ? "cm · 下段は風 m/s"
      : "cm · wind m/s below";
    var html =
      '<div class="map-focus-chart-card map-focus-snow-card">' +
      '<div class="map-focus-chart-card__head">' +
      '<span class="map-focus-chart-card__title">' +
      titleSnow +
      "</span>" +
      '<span class="map-focus-chart-card__sub">' +
      subWind +
      "</span></div>" +
      (legendHtml
        ? '<div class="map-focus-snow-legend-wrap">' + legendHtml + "</div>"
        : "") +
      '<div class="map-focus-snow-strip" style="grid-template-columns:repeat(' +
      cols +
      ',minmax(0,1fr))">';
    segments.forEach(function (s, segIdx) {
      var snowCm = segmentSnowCm(s);
      var rainMm = s.rainMm || 0;
      var missing = !!s.missing;
      var isObs = isObsSegmentLabel(s.labelKey);
      var morning = isMorningSegmentLabel(s.labelKey);
      var displayCm = Math.max(snowCm || 0, snowCm + rainMm / 10);
      var h =
        maxCm > 0
          ? Math.max(
              missing ? 3 : 4,
              Math.round(((displayCm || 0.1) / maxCm) * BAR_MAX_PX),
            )
          : 3;
      var fillStyle = fillFn
        ? fillFn(snowCm, rainMm, { observation: isObs })
        : "background:#7fc8ff";
      var valTxt = missing
        ? "—"
        : snowCm.toFixed(1);
      var windMs = isObs
        ? null
        : windMsForSegment(
            daily,
            targetDayOffset,
            segIdx,
            segments.length,
            WBD,
          );
      var windCls = "map-focus-snow-wind";
      var windTxt = "";
      if (windMs != null) {
        windTxt = String(windMs);
        if (windMs >= STRONG_WIND_MS) {
          windCls += " is-strong";
          windTxt += "!";
        }
      }
      var barCls = "map-focus-snow-bar";
      if (segIdx === DAY_BAND_START) barCls += " is-forecast-start";
      html +=
        '<div class="' +
        barCls +
        '"><div class="map-focus-snow-bar-bg">' +
        (missing ? "" : '<div class="map-focus-snow-val">' + valTxt + "</div>") +
        '<div class="map-focus-snow-fill" style="height:' +
        h +
        "px;" +
        fillStyle +
        '"></div>' +
        (missing
          ? '<div class="map-focus-snow-missing" aria-hidden="true">—</div>'
          : "") +
        '</div><div class="map-focus-snow-label' +
        (morning ? " is-morning" : "") +
        '">' +
        s.labelKey +
        "</div>" +
        (windTxt
          ? '<div class="' + windCls + '">' + windTxt + "</div>"
          : "") +
        "</div>";
    });
    html += "</div></div>";
    return html;
  }

  function renderTempCard(daily, targetDayOffset, getDayIndex, isJa) {
    if (targetDayOffset < 0) return "";
    if (!daily || !Array.isArray(daily.hourly_temp_2m)) return "";
    var dayIdx = getDayIndex(daily, targetDayOffset);
    if (dayIdx == null || dayIdx < 0) return "";
    var arr = daily.hourly_temp_2m;
    var start = dayIdx * 24;
    if (start + 24 > arr.length) return "";
    var slice = arr.slice(start, start + 24);
    var vals = slice.map(function (v) {
      if (v == null || v === "") return null;
      var n = typeof v === "number" ? v : parseFloat(v);
      return Number.isFinite(n) ? n : null;
    });
    var finite = vals.filter(function (v) {
      return v != null;
    });
    if (!finite.length) return "";

    var yMin = Math.min.apply(null, finite.concat([0]));
    var yMax = Math.max.apply(null, finite.concat([0]));
    if (Math.abs(yMax - yMin) < 0.45) {
      yMin -= 1;
      yMax += 1;
    }
    var padY = Math.max(0.4, (yMax - yMin) * 0.08);
    yMin -= padY;
    yMax += padY;

    var W = 280;
    var H = 120;
    var padL = 34;
    var padR = 6;
    var padT = 12;
    var padB = 20;
    var pw = W - padL - padR;
    var ph = H - padT - padB;
    function xFor(i) {
      return padL + (i / 23) * pw;
    }
    function yFor(t) {
      return padT + ph * (1 - (t - yMin) / (yMax - yMin));
    }

    var pathD = "";
    var started = false;
    for (var i = 0; i < 24; i++) {
      var t = vals[i];
      if (t == null) {
        started = false;
        continue;
      }
      var x = xFor(i);
      var y = yFor(t);
      if (!started) {
        pathD += "M" + x.toFixed(1) + " " + y.toFixed(1);
        started = true;
      } else pathD += " L" + x.toFixed(1) + " " + y.toFixed(1);
    }
    if (!pathD) return "";

    var tLo = Math.min.apply(null, finite);
    var tHi = Math.max.apply(null, finite);
    var iMin = vals.indexOf(tLo);
    var iMax = vals.indexOf(tHi);
    var caption = isJa
      ? "1時間ごと · 最低 " + tLo.toFixed(1) + "° / 最高 " + tHi.toFixed(1) + "°"
      : "Hourly · min " + tLo.toFixed(1) + "° / max " + tHi.toFixed(1) + "°";
    var title = isJa ? "気温" : "Temperature";

    var zeroSvg = "";
    if (yMin < 0 && yMax > 0) {
      var y0 = yFor(0);
      zeroSvg =
        '<line class="popup-temp-chart__zero-line" x1="' +
        padL +
        '" y1="' +
        y0.toFixed(2) +
        '" x2="' +
        (W - padR) +
        '" y2="' +
        y0.toFixed(2) +
        '"/>' +
        '<text class="popup-temp-chart__zero-label" x="' +
        (padL + 2) +
        '" y="' +
        Math.max(padT + 9, y0 - 4).toFixed(1) +
        '">0°C</text>';
    }
    var morningRect =
      '<rect x="' +
      xFor(6).toFixed(1) +
      '" y="' +
      padT +
      '" width="' +
      (xFor(10) - xFor(6)).toFixed(1) +
      '" height="' +
      ph +
      '" fill="rgba(77,217,196,.08)"/>';
    var dots =
      '<circle cx="' +
      xFor(iMin).toFixed(1) +
      '" cy="' +
      yFor(tLo).toFixed(1) +
      '" r="3" fill="#7fc8ff"/>' +
      '<text text-anchor="middle" x="' +
      xFor(iMin).toFixed(1) +
      '" y="' +
      (yFor(tLo) + 14).toFixed(1) +
      '" font-size="9" fill="#e8edf3" font-family=\'"Space Mono",monospace\'>' +
      tLo.toFixed(1) +
      "°</text>" +
      '<circle cx="' +
      xFor(iMax).toFixed(1) +
      '" cy="' +
      yFor(tHi).toFixed(1) +
      '" r="3" fill="#f5a623"/>' +
      '<text text-anchor="middle" x="' +
      xFor(iMax).toFixed(1) +
      '" y="' +
      (yFor(tHi) - 6).toFixed(1) +
      '" font-size="9" fill="#e8edf3" font-family=\'"Space Mono",monospace\'>' +
      tHi.toFixed(1) +
      "°</text>";
    var hourTicks = [0, 6, 12, 18, 23]
      .map(function (h) {
        var anchor = h === 0 ? "start" : h === 23 ? "end" : "middle";
        var label = isJa ? h + "時" : h + "h";
        return (
          '<text class="popup-temp-chart__axis" text-anchor="' +
          anchor +
          '" x="' +
          xFor(h).toFixed(1) +
          '" y="' +
          (H - 4) +
          '">' +
          label +
          "</text>"
        );
      })
      .join("");

    return (
      '<div class="map-focus-chart-card map-focus-temp-card popup-temp-chart" role="img" aria-label="' +
      (isJa ? "選択日の気温" : "Temperature for selected day") +
      '">' +
      '<div class="map-focus-chart-card__head">' +
      '<span class="map-focus-chart-card__title">' +
      title +
      "</span>" +
      '<span class="map-focus-chart-card__sub">' +
      caption +
      "</span></div>" +
      '<div class="popup-temp-chart__svg-wrap"><svg viewBox="0 0 ' +
      W +
      " " +
      H +
      '" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      morningRect +
      zeroSvg +
      '<path class="popup-temp-chart__line" d="' +
      pathD +
      '" fill="none"/>' +
      dots +
      hourTicks +
      "</svg></div></div>"
    );
  }

  function attachWindBandsFromHourly(daily) {
    if (!daily || typeof daily !== "object") return;
    var ws10 = daily.hourly_wind_speed_10m;
    var gust10 = daily.hourly_wind_gusts_10m;
    if (!Array.isArray(ws10) || ws10.length < 48) return;
    var bandRanges = [
      [0, 5],
      [5, 10],
      [10, 15],
      [15, 20],
      [20, 24],
    ];
    daily.wind_bands = [];
    for (var day = 0; day < 2; day++) {
      var base = day * 24;
      var dayBands = bandRanges.map(function (range) {
        var from = range[0];
        var to = range[1];
        var maxWs = null;
        var maxGust = null;
        for (var h = base + from; h < base + to && h < ws10.length; h++) {
          var w = ws10[h];
          var g = gust10 && gust10[h];
          if (w != null) maxWs = maxWs == null ? w : Math.max(maxWs, w);
          if (g != null) maxGust = maxGust == null ? g : Math.max(maxGust, g);
        }
        return {
          wind_speed_10m_max:
            maxWs != null ? Math.round(maxWs * 10) / 10 : null,
          wind_gusts_10m_max:
            maxGust != null ? Math.round(maxGust * 10) / 10 : null,
        };
      });
      daily.wind_bands.push(dayBands);
    }
  }

  function buildBundle(params) {
    var isYesterday = params.isYesterday;
    var isJa = params.isJa !== false;
    var chartOpts = {
      daily: params.daily,
      targetDayOffset: params.targetDayOffset,
      isJa: isJa,
      precipBarFillStyle: params.precipBarFillStyle,
      legendHtml: params.legendHtml || "",
      WindBandsDisplay: params.WindBandsDisplay,
    };
    var segments;
    if (isYesterday) {
      segments = buildYesterdayObsSegments(
        params.prevBandsFn,
        params.jpdPop,
        isJa,
      );
    } else {
      segments = buildForecastSegments(params);
    }
    return {
      snowHtml: renderSnowCard(segments, chartOpts),
      tempHtml: isYesterday
        ? ""
        : renderTempCard(
            params.daily,
            params.targetDayOffset,
            params.getDayIndex,
            isJa,
          ),
    };
  }

  var api = {
    STRONG_WIND_MS: STRONG_WIND_MS,
    kmhToMs: kmhToMs,
    segmentSnowCm: segmentSnowCm,
    buildForecastSegments: buildForecastSegments,
    buildYesterdayObsSegments: buildYesterdayObsSegments,
    renderSnowCard: renderSnowCard,
    renderTempCard: renderTempCard,
    buildBundle: buildBundle,
    attachWindBandsFromHourly: attachWindBandsFromHourly,
    windMsForSegment: windMsForSegment,
  };

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  } else {
    global.MapFocusCharts = api;
  }
})(
  typeof window !== "undefined"
    ? window
    : typeof globalThis !== "undefined"
      ? globalThis
      : this,
);