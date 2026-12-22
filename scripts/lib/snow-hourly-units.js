/**
 * Open-Meteo `hourly.snowfall` / `daily.snowfall_sum` are centimetres of snow depth equivalent.
 * Legacy UI code names the field snowMm but stores cm for forecast hourly rows.
 */

function isSnowHourlyCm() {
  return true;
}

/** @param {number|null|undefined} hourlySnowfall */
function hourlySnowToCm(hourlySnowfall) {
  if (hourlySnowfall == null || !Number.isFinite(hourlySnowfall)) return 0;
  return hourlySnowfall;
}

/**
 * Timeline segment: { snowCm?, snowMm?, rainMm?, missing? }
 * - Forecast hourly rows: snowMm holds cm (misnamed).
 * - Older rows from SnowOutlook bands: snowMm was cm×10; snowCm preferred when set.
 */
function segmentSnowCm(seg) {
  if (!seg) return 0;
  if (seg.snowCm != null && Number.isFinite(seg.snowCm)) return seg.snowCm;
  const raw = Number(seg.snowMm) || 0;
  if (seg.bandPackCm) return raw;
  return hourlySnowToCm(raw);
}

module.exports = {
  isSnowHourlyCm,
  hourlySnowToCm,
  segmentSnowCm,
};