/**
 * Resort snow metadata helpers (Node + browser).
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ResortSnowMetadata = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  function resortsMapFromMetadataDoc(doc) {
    if (!doc || typeof doc !== "object") return {};
    var resorts = doc.resorts;
    if (resorts && typeof resorts === "object") return resorts;
    return doc;
  }

  function metaEntry(metaById, resort) {
    if (!resort || !metaById) return null;
    var e = metaById[resort.id] ?? metaById[String(resort.id)];
    return e && typeof e === "object" ? e : null;
  }

  function snowLat(resort, metaById) {
    var e = metaEntry(metaById, resort);
    if (e && typeof e.snow_lat === "number" && Number.isFinite(e.snow_lat)) return e.snow_lat;
    return resort.lat;
  }

  function snowLng(resort, metaById) {
    var e = metaEntry(metaById, resort);
    if (e && typeof e.snow_lng === "number" && Number.isFinite(e.snow_lng)) return e.snow_lng;
    return resort.lng;
  }

  function snowReprElevM(resort, metaById) {
    var e = metaEntry(metaById, resort);
    if (e && typeof e.snow_repr_elev_m === "number" && Number.isFinite(e.snow_repr_elev_m)) {
      return e.snow_repr_elev_m;
    }
    var top = resort.elevation && resort.elevation.top;
    return top != null && Number.isFinite(top) ? top : null;
  }

  var ELEVATION_SNOW_FACTORS_DEFAULT = { base_m: 500, factor_per_m: 0.00025, max: 1.5 };

  function forecastSnowElevationFactor(resort, metaById, elevationSnowFactors) {
    var cfg = elevationSnowFactors || {};
    var rid = resort != null ? String(resort.id) : "";
    var resortCfg =
      cfg.by_resort_id && rid && cfg.by_resort_id[rid] ? cfg.by_resort_id[rid] : {};
    if (resortCfg.factor != null) return resortCfg.factor;

    var repr = snowReprElevM(resort, metaById);
    if (repr != null && repr > 0) return 1;

    var def = cfg.default || ELEVATION_SNOW_FACTORS_DEFAULT;
    var regionCfg =
      cfg.by_region && resort && resort.region && cfg.by_region[resort.region]
        ? cfg.by_region[resort.region]
        : {};
    var base_m = regionCfg.base_m != null ? regionCfg.base_m : def.base_m != null ? def.base_m : 500;
    var factor_per_m =
      regionCfg.factor_per_m != null
        ? regionCfg.factor_per_m
        : def.factor_per_m != null
          ? def.factor_per_m
          : 0.00025;
    var max = regionCfg.max != null ? regionCfg.max : def.max != null ? def.max : 1.5;
    var anchor = resort && resort.elevation ? resort.elevation.top : 0;
    var f = 1 + (anchor - base_m) * factor_per_m;
    return Math.max(1, Math.min(max, f));
  }

  return {
    ELEVATION_SNOW_FACTORS_DEFAULT: ELEVATION_SNOW_FACTORS_DEFAULT,
    resortsMapFromMetadataDoc: resortsMapFromMetadataDoc,
    snowLat: snowLat,
    snowLng: snowLng,
    snowReprElevM: snowReprElevM,
    forecastSnowElevationFactor: forecastSnowElevationFactor,
  };
});