/**
 * Discover official live camera URLs from Japow Now prefecture pages.
 * Links are never published — japow-now.com stays on BLOCKED_HOSTS (discovery only).
 */
import https from "https";

const JAPOW_ORIGIN = "https://www.japow-now.com";

/** Japow resort slug → JAPOWSERCH resort id */
export const JAPOW_RESORT_SLUG_TO_ID = {
  shizukuishi: 115,
  kunimidaira: 113,
  "okunakayama-kogen": 112,
  akabane: 117,
  geto: 114,
  "hachimantai-shimokura": 119,
  "hachimantai-resort-panorama": 120,
  appi: 109,
  "mount-jeans": 195,
  "mount-jeans-shibata": 195,
  naeba: 325,
  kagura: 324,
  gala: 306,
  "gala-yuzawa": 306,
  furano: 54,
  "myoko-suginohara": 339,
};

const PREF_SLUGS = [
  "hokkaido",
  "aomori",
  "iwate",
  "miyagi",
  "akita",
  "yamagata",
  "fukushima",
  "niigata",
  "nagano",
  "gunma",
  "tochigi",
  "ibaraki",
  "yamanashi",
  "shizuoka",
  "toyama",
  "ishikawa",
  "fukui",
  "gifu",
  "aichi",
  "mie",
  "shiga",
  "kyoto",
  "hyogo",
  "tottori",
  "shimane",
  "okayama",
  "hiroshima",
  "yamaguchi",
  "tokushima",
  "kagawa",
  "ehime",
  "kochi",
  "fukuoka",
  "saga",
  "nagasaki",
  "kumamoto",
  "oita",
  "miyazaki",
  "kagoshima",
  "okinawa",
];

const ROAD_HOST_RE =
  /driveplaza\.com|mlit\.go\.jp|road-info|nexco|e-nexco|jartic|hatenasphere\.com\/toshibu/i;

const OFFICIAL_CAM_URL_RE = /livecamera|live-camera|live_cam|livecam|live\.html|\/camera\//i;

function fetchText(url) {
  return new Promise((resolve, reject) => {
    https
      .get(url, { headers: { "User-Agent": "JAPOWSERCH-japow-livecam-discovery" } }, (res) => {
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
 * @param {string} html
 * @returns {{ slug: string, label: string, officialUrl: string }[]}
 */
export function parseJapowPrefectureLivecamHtml(html) {
  if (!html || typeof html !== "string") return [];
  const re =
    /\/ja\/resort\/([a-z0-9-]+)"[^>]*>([^<]*)<\/a>[\s\S]*?(?:data-link-type="official"[^>]*href="([^"]+)"|href="([^"]+)"[^>]*data-link-type="official")/g;
  const out = [];
  const seen = new Set();
  let m;
  while ((m = re.exec(html))) {
    const slug = m[1];
    const officialUrl = m[3] || m[4];
    const key = `${slug}:${officialUrl}`;
    if (seen.has(key)) continue;
    seen.add(key);
    try {
      const host = new URL(officialUrl).hostname;
      if (ROAD_HOST_RE.test(host) || ROAD_HOST_RE.test(officialUrl)) continue;
      if (!OFFICIAL_CAM_URL_RE.test(officialUrl)) continue;
    } catch {
      continue;
    }
    out.push({ slug, label: m[2].trim(), officialUrl });
  }
  return out;
}

function normalizeName(s) {
  return String(s || "")
    .replace(/\s/g, "")
    .replace(/スキー場|スノーパーク|スノーリゾート|高原|リゾート/g, "")
    .toLowerCase();
}

/**
 * @param {string} slug
 * @param {string} label
 * @param {{ id: number, name: string }[]} resorts
 */
export function japowSlugToResortId(slug, label, resorts) {
  if (JAPOW_RESORT_SLUG_TO_ID[slug] != null) return JAPOW_RESORT_SLUG_TO_ID[slug];
  const lab = normalizeName(label);
  for (const r of resorts) {
    const n = normalizeName(r.name);
    if (!n || !lab) continue;
    if (n.includes(lab) || lab.includes(n)) return r.id;
  }
  return null;
}

/**
 * @param {{ id: number, name: string }[]} resorts
 * @param {string[] | undefined} prefSlugs
 * @returns {Promise<Record<number, { url: string, slug: string, label: string, pref: string }>>}
 */
export async function fetchJapowOfficialLivecamMap(resorts, prefSlugs = PREF_SLUGS) {
  /** @type {Record<number, { url: string, slug: string, label: string, pref: string }>} */
  const out = {};
  for (const pref of prefSlugs) {
    let html;
    try {
      html = await fetchText(`${JAPOW_ORIGIN}/ja/livecams/${pref}`);
    } catch {
      continue;
    }
    for (const row of parseJapowPrefectureLivecamHtml(html)) {
      const id = japowSlugToResortId(row.slug, row.label, resorts);
      if (id == null || out[id]) continue;
      out[id] = {
        url: row.officialUrl,
        slug: row.slug,
        label: row.label,
        pref,
      };
    }
  }
  return out;
}