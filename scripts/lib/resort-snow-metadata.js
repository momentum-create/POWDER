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

module.exports = {
  resortsMapFromMetadataDoc,
  snowLat,
  snowLng,
  snowReprElevM,
};