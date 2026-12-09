/**
 * 複数アメダス観測点の降雪を距離・標高で加重融合（フェーズ1 A1）。
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.AmedasFusion = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function num(v) {
    return v == null || v === "" || Number.isNaN(Number(v)) ? null : Number(v);
  }

  function fusionWeight(cand) {
    if (!cand) return 0;
    const d = num(cand.dist_km);
    const et = num(cand.elev_diff_top_m);
    const distTerm = d == null ? 20 : d;
    const elevTerm = et == null ? 400 : Math.abs(et);
    return 1 / (1 + distTerm / 8 + elevTerm / 250);
  }

  function weightedMean(pairs) {
    let sumW = 0;
    let sumV = 0;
    for (let i = 0; i < pairs.length; i++) {
      const p = pairs[i];
      if (p.v == null || !Number.isFinite(p.v) || p.w <= 0) continue;
      sumW += p.w;
      sumV += p.v * p.w;
    }
    if (sumW <= 0) return null;
    return Math.round((sumV / sumW) * 10) / 10;
  }

  function stationCandidates(resortId, linksDoc) {
    if (!linksDoc) return [];
    const primary = linksDoc[String(resortId)];
    if (!primary || primary.usable !== true) return [];
    const out = [primary];
    if (Array.isArray(primary.alternates)) {
      for (let i = 0; i < primary.alternates.length; i++) {
        const alt = primary.alternates[i];
        if (alt && alt.station_id && alt.usable !== false) out.push(alt);
      }
    }
    return out;
  }

  function fusePrevDay(hourlyDoc, liveDoc, candidates, nowMs, opts) {
    const prevDayFn = opts && opts.prevDayFn;
    if (!prevDayFn || !hourlyDoc || !candidates || candidates.length === 0) return null;
    const bands = [];
    const ids = [];
    for (let i = 0; i < candidates.length; i++) {
      const cand = candidates[i];
      const sid = String(cand.station_id);
      const row = prevDayFn(hourlyDoc, liveDoc, sid, nowMs);
      if (!row) continue;
      const w = fusionWeight(cand);
      if (w <= 0) continue;
      bands.push({ w, row, stationId: sid });
      ids.push(sid);
    }
    if (bands.length === 0) return null;
    const fuseField = function (key) {
      return weightedMean(
        bands.map(function (b) {
          return { w: b.w, v: b.row[key] != null ? num(b.row[key]) : null };
        })
      );
    };
    const single = bands.length === 1 ? bands[0].row : null;
    const out = {
      jst: single ? single.jst : bands[0].row.jst,
      total: fuseField("total"),
      h15_24: fuseField("h15_24"),
      h15_18: fuseField("h15_18"),
      h18_24: fuseField("h18_24"),
      h12_18: fuseField("h12_18"),
      fusion_n: bands.length,
      fusion_station_ids: ids,
      fusion_method: bands.length > 1 ? "weighted" : "single",
    };
    if (
      out.total == null &&
      out.h15_24 == null &&
      out.h15_18 == null &&
      out.h18_24 == null &&
      out.h12_18 == null
    ) {
      return null;
    }
    return out;
  }

  return {
    fusionWeight: fusionWeight,
    weightedMean: weightedMean,
    stationCandidates: stationCandidates,
    fusePrevDay: fusePrevDay,
  };
});