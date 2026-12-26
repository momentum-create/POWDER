/**
 * Parse Weathernews ski live camera index and match to JAPOWSERCH resort ids.
 */
import https from "https";

const WNI_CAMERA_URL = "https://weathernews.jp/ski/camera/";
const WNI_ORIGIN = "https://weathernews.jp";

/** WNI display name -> resort id when automatic match is insufficient. */
export const WNI_NAME_TO_RESORT_ID = {
  妙高高原関温泉: 341,
  "水上高原・奥利根温泉　藤原スキー場": 204,
  ニセコモイワスキーリゾート: 21,
  ニセコHANAZONOリゾート: 19,
  ニセコビレッジスキーリゾート: 20,
  グリーンピア大沼スキー場: 76,
  "HAKUBA VALLEY 爺ガ岳スキー場": 293,
  八幡平リゾート・パノラマスキー場: 120,
  あわすのスキー場: 351,
};

/**
 * @param {string} html
 * @returns {{ wniName: string, spotPath: string }[]}
 */
export function parseWeathernewsCameraHtml(html) {
  if (!html || typeof html !== "string") return [];
  const parts = html.split('<div class="skicam__area_spot">').slice(1);
  const spots = [];
  for (const part of parts) {
    const h3 = part.match(/<h3>([^<]+)<\/h3>/);
    const href = part.match(/href="(\/ski\/spot\/\d+\/)"/);
    if (h3 && href) spots.push({ wniName: h3[1].trim(), spotPath: href[1] });
  }
  return spots;
}

export function normalizeResortLabel(name) {
  return String(name || "")
    .replace(/\s/g, "")
    .replace(
      /スキー場|スキーリゾート|スキー＆スノーパーク|スノーリゾート|高原|スノーパーク/g,
      "",
    )
    .replace(/＆/g, "")
    .toLowerCase();
}

/**
 * @param {string} wniName
 * @param {{ id: number, name: string }[]} resorts
 * @returns {number | null}
 */
export function matchWniNameToResortId(wniName, resorts) {
  if (WNI_NAME_TO_RESORT_ID[wniName] != null) return WNI_NAME_TO_RESORT_ID[wniName];

  const w = normalizeResortLabel(wniName);
  for (const r of resorts) {
    const n = normalizeResortLabel(r.name);
    if (!n || !w) continue;
    if (w.includes(n) || n.includes(w)) return r.id;
    const prefixes = ["ニセコ", "札幌", "妙高", "白馬", "軽井沢", "北志賀"];
    let wcore = w;
    let ncore = n;
    for (const p of prefixes) {
      if (wcore.startsWith(p)) wcore = wcore.slice(p.length);
      if (ncore.startsWith(p)) ncore = ncore.slice(p.length);
    }
    if (wcore.length >= 2 && ncore.length >= 2 && (wcore.includes(ncore) || ncore.includes(wcore))) {
      return r.id;
    }
  }
  return null;
}

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "JAPOWSERCH-build-resort-livecams" } }, (res) => {
        let body = "";
        res.on("data", (c) => {
          body += c;
        });
        res.on("end", () => {
          if (res.statusCode && res.statusCode >= 400) {
            reject(new Error(`HTTP ${res.statusCode} ${url}`));
            return;
          }
          resolve(body);
        });
      })
      .on("error", reject);
  });
}

/**
 * @param {{ id: number, name: string }[]} resorts
 * @returns {Promise<Record<number, { url: string, wniName: string }>>}
 */
export async function fetchWeathernewsLivecamMap(resorts) {
  const html = await fetchText(WNI_CAMERA_URL);
  const spots = parseWeathernewsCameraHtml(html);
  /** @type {Record<number, { url: string, wniName: string }>} */
  const out = {};
  const usedIds = new Set();

  for (const spot of spots) {
    const id = matchWniNameToResortId(spot.wniName, resorts);
    if (id == null || usedIds.has(id)) continue;
    const url = new URL(spot.spotPath, WNI_ORIGIN).href;
    out[id] = { url, wniName: spot.wniName };
    usedIds.add(id);
  }
  return out;
}