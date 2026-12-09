/**
 * FEATURED などの公式 URL を取得し、積雪深らしき数値にマッチする pattern を自動登録候補にする。
 * 用法: node scripts/discover-resort-snow-fetchers.js [--write]
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const HTML = path.join(ROOT, "index.html");
const OUT = path.join(ROOT, "data", "resort-snow-fetchers.json");
const UA = "Japowsearch/1.0 (discover-resort-snow; +https://japowsearch.com)";

const PATTERNS = [
  { pattern: "積雪：<span>([0-9]{1,3})</span>cm", depth_group: 1 },
  { pattern: "積雪(?:深|の深さ)?[：:\\s]*([0-9]{1,3})\\s*cm", depth_group: 1 },
  { pattern: "積雪[：:\\s]*([0-9]{1,3})\\s*cm", depth_group: 1 },
  { pattern: "スノー状況[^0-9]{0,40}([0-9]{1,3})\\s*cm", depth_group: 1 },
  { pattern: "Snow\\s*Depth[^0-9]{0,20}([0-9]{1,3})\\s*cm", depth_group: 1, flags: "i" },
  { pattern: "snow\\s*depth[^0-9]{0,20}([0-9]{1,3})", depth_group: 1, flags: "i" },
];

/** リゾート ID 別の積雪ページ（公式トップが JS のとき） */
const URL_OVERRIDES = {
  "151": "https://www.zao-ski.or.jp/snow/",
  "172": "https://www.zao-ski.or.jp/snow/",
  "160": "https://www.zao-ski.or.jp/snow/",
  "161": "http://www.zaoliza.co.jp/snow/",
};

function urlsToTry(resort) {
  const base = URL_OVERRIDES[String(resort.id)] || resort.url;
  if (!base || !String(base).startsWith("http")) return [];
  const b = String(base).replace(/\/$/, "");
  const roots = [b];
  if (!/\/snow\/?$/i.test(b)) {
    roots.push(b + "/snow/", b + "/snow", b + "/winter/snow-info/", b + "/ski/snow/");
  }
  return [...new Set(roots)];
}

function extractResorts(html) {
  const startMarker = "const RESORTS = ";
  const startIdx = html.indexOf(startMarker);
  let pos = startIdx + startMarker.length;
  let depth = 1;
  const begin = pos;
  pos++;
  while (pos < html.length && depth > 0) {
    const ch = html[pos];
    if (ch === "[" || ch === "{") depth++;
    else if (ch === "]" || ch === "}") depth--;
    pos++;
  }
  return JSON.parse(html.slice(begin, pos));
}

function featuredIds(html) {
  const m = html.match(/const FEATURED_IDS = new Set\(\[([^\]]+)\]/);
  if (!m) return new Set();
  return new Set(
    m[1]
      .split(",")
      .map((x) => parseInt(x.trim(), 10))
      .filter((n) => Number.isFinite(n))
  );
}

async function probeUrl(url) {
  const res = await fetch(url, {
    headers: { "User-Agent": UA, Accept: "text/html" },
    redirect: "follow",
  });
  if (!res.ok) return null;
  let html = await res.text();
  if (html.length > 800000) html = html.slice(0, 800000);
  for (const p of PATTERNS) {
    const re = new RegExp(p.pattern, p.flags || "i");
    const m = html.match(re);
    if (!m) continue;
    const g = p.depth_group != null ? p.depth_group : 1;
    const n = parseInt(m[g], 10);
    if (Number.isFinite(n) && n >= 0 && n <= 800) {
      return {
        url,
        pattern: p.pattern,
        flags: p.flags || "i",
        depth_group: g,
        sample_cm: n,
      };
    }
  }
  return null;
}

async function probe(resort) {
  for (const u of urlsToTry(resort)) {
    try {
      const hit = await probeUrl(u);
      if (hit) return hit;
    } catch {
      /* next */
    }
  }
  return null;
}

async function main() {
  const write = process.argv.includes("--write");
  const html = fs.readFileSync(HTML, "utf8");
  const featured = featuredIds(html);
  const resorts = extractResorts(html).filter(
    (r) => featured.has(r.id) && r.url && String(r.url).startsWith("http")
  );
  const existing = fs.existsSync(OUT)
    ? JSON.parse(fs.readFileSync(OUT, "utf8")).fetchers || {}
    : {};
  const fetchers = { ...existing };
  let ok = 0;
  let fail = 0;
  for (const r of resorts) {
    if (fetchers[String(r.id)]) continue;
    try {
      const hit = await probe(r);
      if (hit) {
        fetchers[String(r.id)] = {
          url: hit.url,
          pattern: hit.pattern,
          flags: hit.flags,
          depth_group: hit.depth_group,
          _name: r.name,
          _sample_cm: hit.sample_cm,
        };
        ok++;
        console.error(`ok ${r.id} ${r.name} → ${hit.sample_cm}cm`);
      } else {
        fail++;
        console.error(`miss ${r.id} ${r.name}`);
      }
    } catch (e) {
      fail++;
      console.error(`fail ${r.id}`, e.message || e);
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  const doc = {
    _comment: "A4: official-page snow depth. Run discover with --write or fetch-resort-snow-official.js",
    fetchers,
  };
  if (write) {
    fs.writeFileSync(OUT, JSON.stringify(doc, null, 2) + "\n", "utf8");
    console.error(`wrote ${OUT}: ${Object.keys(fetchers).length} fetchers (${ok} new, ${fail} miss)`);
  } else {
    console.log(JSON.stringify(doc, null, 2));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});