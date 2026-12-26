/**
 * SKIDAY ski live cameras (skiday.app/livecam/*).
 * Index is maintained in data/skiday-livecam-index.json (from skiday.app/livecam UI).
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const SKIDAY_ORIGIN = "https://skiday.app";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const indexPath = path.join(root, "data", "skiday-livecam-index.json");

/**
 * @returns {{ slug: string, label: string, resort_id: number }[]}
 */
export function loadSkidayIndexEntries() {
  const doc = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  return (doc.entries || []).filter((e) => e.slug && e.resort_id);
}

/**
 * @param {{ id: number }[]} resorts
 * @returns {Record<number, { url: string, slug: string, label: string }>}
 */
export function skidayLivecamMapForResorts(resorts) {
  const idSet = new Set(resorts.map((r) => r.id));
  /** @type {Record<number, { url: string, slug: string, label: string }>} */
  const out = {};
  for (const e of loadSkidayIndexEntries()) {
    if (!idSet.has(e.resort_id)) continue;
    const url = `${SKIDAY_ORIGIN}/livecam/${e.slug}`;
    if (out[e.resort_id]) continue;
    out[e.resort_id] = { url, slug: e.slug, label: e.label };
  }
  return out;
}