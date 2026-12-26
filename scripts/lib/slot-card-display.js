/**
 * A向け 時間帯カード（夜の雪・午前・午後）。
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.SlotCardDisplay = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var STRONG_WIND_MS = 10;
  var RAIN_MM = 0.5;
  var LOW_SNOW_CM = 5;

  function esc(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/"/g, "&quot;");
  }

  function windTempLine(sl, isJa) {
    if (!sl) return isJa ? "データなし" : "No data";
    var parts = [];
    if (sl.wind_max_ms != null) {
      parts.push(isJa ? "最大風 " + sl.wind_max_ms + "m/s" : "Wind " + sl.wind_max_ms + " m/s");
    } else {
      parts.push(isJa ? "風 取得できず" : "Wind n/a");
    }
    if (sl.temp_min_c != null) {
      parts.push(isJa ? "最低 " + sl.temp_min_c + "°" : "Low " + sl.temp_min_c + "°");
    }
    return parts.join(" · ");
  }

  function slotLabel(sl, isJa) {
    if (!sl) return { w: isJa ? "データなし" : "No data", d: "", bad: false };
    var wind = sl.wind_max_ms;
    var rain = sl.rain_mm;
    var snow = sl.snow_cm;
    var sub = windTempLine(sl, isJa);
    var badWind = wind != null && wind >= STRONG_WIND_MS;
    var badRain = rain != null && rain >= RAIN_MM;
    if (badRain) return { w: isJa ? "▲ 雨" : "▲ rain", d: sub, bad: true };
    if (badWind) return { w: isJa ? "▲ 強風" : "▲ wind", d: sub, bad: true };
    var w =
      snow != null && snow >= 1 ? (isJa ? "❄ 小雪" : "Light snow") : isJa ? "☁ くもり" : "Cloudy";
    return { w: w, d: sub, bad: false };
  }

  function formatWindCell(sl, isJa) {
    if (!sl) return "—";
    if (sl.wind_max_ms == null) return isJa ? "取得できず" : "n/a";
    return sl.wind_max_ms + (isJa ? "m/s" : " m/s");
  }

  function formatSnowCell(sl, isJa) {
    if (!sl || sl.snow_cm == null) return "—";
    if (sl.snow_cm === 0) return isJa ? "なし" : "none";
    return sl.snow_cm + "cm";
  }

  function glance(rank, slots, opKey, isJa) {
    if (!slots) return "";
    var am = slotLabel(slots.am, isJa);
    var pm = slotLabel(slots.pm, isJa);
    if (rank === 1 && opKey === "open" && !am.bad && !pm.bad && slots.night_total && slots.night_total.snow_cm != null) {
      return isJa ? "<b>本命</b>　夜に積もって、午後も穏やか" : "<b>Top pick</b> · snow overnight, calm PM";
    }
    if (!am.bad && pm.bad) return isJa ? "<b>午前向き</b>　午後は風か雨" : "<b>AM OK</b> · wind/rain PM";
    if (am.bad && pm.bad) {
      return isJa ? "<b>見送り寄り</b>　午前も午後も風か雨" : "<b>Skip</b> · wind/rain AM & PM";
    }
    if (
      pm.bad &&
      slots.night_total &&
      slots.night_total.snow_cm != null &&
      slots.night_total.snow_cm < LOW_SNOW_CM
    ) {
      return isJa ? "<b>見送り寄り</b>　雪少・午後注意" : "<b>Weak</b> · little snow, PM risk";
    }
    return "";
  }

  function buildDetailTable(slots, isJa, opts) {
    opts = opts || {};
    if (!slots) return "";
    var isToday = opts.dayOffset === 0;
    var rows;
    if (isToday) {
      rows = [
        [isJa ? "昨夜 15–24" : "Last night 15–24", slots.tonight],
        [isJa ? "朝 0–8" : "Dawn 0–8", slots.dawn],
        [isJa ? "午前" : "AM", slots.am],
        [isJa ? "午後" : "PM", slots.pm],
        [isJa ? "今夜 15–24" : "Tonight 15–24", opts.eveningSlot],
      ];
    } else {
      rows = [
        [isJa ? "今夜 15–24" : "Eve 15–24", slots.tonight],
        [isJa ? "朝 0–8" : "Dawn 0–8", slots.dawn],
        [isJa ? "午前" : "AM", slots.am],
        [isJa ? "午後" : "PM", slots.pm],
      ];
    }
    var h =
      '<table class="slot-detail-table"><thead><tr><th></th><th>' +
      (isJa ? "雪" : "Snow") +
      '</th><th>' +
      (isJa ? "風" : "Wind") +
      '</th><th>' +
      (isJa ? "気温" : "Temp") +
      '</th><th>' +
      (isJa ? "雨" : "Rain") +
      "</th></tr></thead><tbody>";
    for (var i = 0; i < rows.length; i++) {
      var sl = rows[i][1];
      h +=
        "<tr><th>" +
        esc(rows[i][0]) +
        "</th><td>" +
        formatSnowCell(sl, isJa) +
        "</td><td>" +
        formatWindCell(sl, isJa) +
        "</td><td>" +
        (sl && sl.temp_min_c != null ? sl.temp_min_c + "°" : "—") +
        "</td><td>" +
        (sl && sl.rain_mm != null
          ? sl.rain_mm >= RAIN_MM
            ? isJa
              ? "あり"
              : "yes"
            : isJa
              ? "なし"
              : "no"
          : "—") +
        "</td></tr>";
    }
    return h + "</tbody></table>";
  }

  function buildSlotBlockHtml(p) {
    p = p || {};
    var slots = p.slots;
    if (!slots) return "";
    var isJa = !!p.isJa;
    var rank = p.rank || 0;
    var maxNight = p.maxNightCm > 0 ? p.maxNightCm : 1;
    var night = slots.night_total ? slots.night_total.snow_cm : null;
    var barW = night != null ? Math.min(100, Math.round((night / maxNight) * 100)) : 0;
    var am = slotLabel(slots.am, isJa);
    var pm = slotLabel(slots.pm, isJa);
    var opKey = (p.operating && p.operating.key) || "unknown";
    var g = glance(rank, slots, opKey, isJa);
    var src = isJa ? "新雪・予報" : "Snow · fcst";
    var nightCell =
      '<div class="top-card-slot-snow"><div class="top-card-slot-snow-val">' +
      (night != null ? night + '<small>cm</small>' : "—") +
      '</div><div class="top-card-slot-bar"><i style="width:' +
      barW +
      '%"></i></div><div class="top-card-slot-src">' +
      src +
      "</div></div>";
    var slotCell = function (lab, extra) {
      return (
        '<div class="top-card-slot-cell' +
        (lab.bad ? " top-card-slot-cell--warn" : "") +
        '"><div class="top-card-slot-cell-w">' +
        esc(lab.w) +
        '</div><div class="top-card-slot-cell-d">' +
        esc(lab.d) +
        "</div>" +
        (extra || "") +
        "</div>"
      );
    };
    var detailTable =
      p.detailOpen &&
      buildDetailTable(slots, isJa, {
        dayOffset: p.dayOffset,
        eveningSlot: p.eveningSlot,
      });
    var livecam = p.detailOpen && p.livecamLinkHtml ? p.livecamLinkHtml : "";
    var detail = detailTable
      ? '<div class="top-card-slot-detail-panel">' +
        detailTable +
        (livecam ? '<div class="top-card-slot-livecam">' + livecam + "</div>" : "") +
        "</div>"
      : "";
    var toggle =
      '<button type="button" class="top-card-slot-detail-btn" onclick="toggleTopSlotDetail(' +
      p.resortId +
      ',event)" aria-expanded="' +
      (p.detailOpen ? "true" : "false") +
      '">' +
      (isJa ? "内訳 " : "Detail ") +
      (p.detailOpen ? "▴" : "▾") +
      "</button>";
    return (
      '<div class="top-card-slot" data-slot-card="1">' +
      '<div class="top-card-slot-cols" aria-hidden="true"><span>' +
      (isJa ? "夜の雪" : "Night") +
      "</span><span>" +
      (isJa ? "午前" : "AM") +
      "</span><span>" +
      (isJa ? "午後" : "PM") +
      "</span></div>" +
      '<div class="top-card-slot-grid">' +
      nightCell +
      slotCell(am) +
      slotCell(pm) +
      "</div>" +
      (g ? '<div class="top-card-slot-glance">' + g + "</div>" : "") +
      toggle +
      detail +
      "</div>"
    );
  }

  function expandDaySlots(packed) {
    if (!packed) return null;
    if (packed.night_total || packed.tonight) return packed;
    function u(a) {
      if (!Array.isArray(a)) return null;
      return {
        snow_cm: a[0] != null ? a[0] : null,
        rain_mm: a[1] != null ? a[1] : null,
        temp_min_c: a[2] != null ? a[2] : null,
        wind_max_ms: a[3] != null ? a[3] : null,
      };
    }
    return {
      night_total: packed.n != null ? { snow_cm: packed.n } : null,
      tonight: u(packed.t),
      dawn: u(packed.d),
      am: u(packed.a),
      pm: u(packed.p),
    };
  }

  function buildMetaPrimary(slots, isJa) {
    var n = slots && slots.night_total ? slots.night_total.snow_cm : null;
    if (n == null) return isJa ? "夜の雪 —" : "Night —";
    return isJa ? "夜の雪 " + n + "cm" : "Night " + n + " cm";
  }

  return {
    STRONG_WIND_MS: STRONG_WIND_MS,
    RAIN_MM: RAIN_MM,
    slotLabel: slotLabel,
    glance: glance,
    buildSlotBlockHtml: buildSlotBlockHtml,
    buildDetailTable: buildDetailTable,
    buildMetaPrimary: buildMetaPrimary,
    expandDaySlots: expandDaySlots,
    windTempLine: windTempLine,
  };
});