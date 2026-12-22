"use strict";

/** @param {unknown} doc */
function resortsMapFromMetadataDoc(doc) {
  if (!doc || typeof doc !== "object") return {};
  const resorts = /** @type {{ resorts?: Record<string, unknown> }} */ (doc).resorts;
  if (resorts && typeof resorts === "object") return resorts;
  return /** @type {Record<string, unknown>} */ (doc);
}

function metaEntry(metaById, resort) {
  if (!resort || !metaById) return null;
  const e = metaById[resort.id] ?? metaById[String(resort.id)];
  return e && typeof e === "object" ? e : null;
}

function snowLat(resort, metaById) {
  const e = metaEntry(metaById, resort);
  if (e && typeof e.snow_lat === "number" && Number.isFinite(e.snow_lat)) return e.snow_lat;
  return resort.lat;
}

function snowLng(resort, metaById) {
  const e = metaEntry(metaById, resort);
  if (e && typeof e.snow_lng === "number" && Number.isFinite(e.snow_lng)) return e.snow_lng;
  return resort.lng;
}

function snowReprElevM(resort, metaById) {
  const e = metaEntry(metaById, resort);
  if (e && typeof e.snow_repr_elev_m === "number" && Number.isFinite(e.snow_repr_elev_m)) {
    return e.snow_repr_elev_m;
  }
  const top = resort.elevation?.top;
  return top != null && Number.isFinite(top) ? top : null;
}

const ELEVATION_SNOW_FACTORS_DEFAULT = { base_m: 500, factor_per_m: 0.00025, max: 1.5 };

/**
 * Scale for snowfall_sum / hourly snow when Open-Meteo was NOT requested at repr elev.
 * When API uses snow_repr_elev_m (static cache + client fetch), extra vertical scaling is 1.
 */
function forecastSnowElevationFactor(resort, metaById, elevationSnowFactors) {
  const cfg = elevationSnowFactors || {};
  const rid = resort != null ? String(resort.id) : "";
  const resortCfg =
    cfg.by_resort_id && rid && cfg.by_resort_id[rid] ? cfg.by_resort_id[rid] : {};
  if (resortCfg.factor != null) return resortCfg.factor;

  const repr = snowReprElevM(resort, metaById);
  if (repr != null && repr > 0) return 1;

  const def = cfg.default || ELEVATION_SNOW_FACTORS_DEFAULT;
  const regionCfg =
    cfg.by_region && resort?.region && cfg.by_region[resort.region]
      ? cfg.by_region[resort.region]
      : {};
  const base_m = regionCfg.base_m ?? def.base_m ?? 500;
  const factor_per_m = regionCfg.factor_per_m ?? def.factor_per_m ?? 0.00025;
  const max = regionCfg.max ?? def.max ?? 1.5;
  const anchor = resort?.elevation?.top ?? 0;
  const f = 1 + (anchor - base_m) * factor_per_m;
  return Math.max(1, Math.min(max, f));
}

module.exports = {
  ELEVATION_SNOW_FACTORS_DEFAULT,
  resortsMapFromMetadataDoc,
  snowLat,
  snowLng,
  snowReprElevM,
  forecastSnowElevationFactor,
};