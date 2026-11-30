/**
 * 全スキー場に、アメダス積雪観測所のうち最も近い1件を紐づける。
 * 観測所表が変わったら再実行する。40km 超は usable:false。
 */
const path = require("path");
const fs = require("fs");
const lib = require("./lib/amedas-snow");

const ROOT = path.join(__dirname, "..");

function parseArgs(argv) {
  const out = {
    html: path.join(ROOT, "index.html"),
    overrides: path.join(ROOT, "data", "amedas-snow-overrides.json"),
    out: path.join(ROOT, "data", "amedas-snow-links.json"),
    table: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--html") out.html = argv[++i];
    else if (a === "--overrides") out.overrides = argv[++i];
    else if (a === "--out") out.out = argv[++i];
    else if (a === "--table") out.table = argv[++i];
    else throw new Error(`不明な引数です: ${a}`);
  }
  return out;
}

async function loadTable(args) {
  if (args.table) return JSON.parse(fs.readFileSync(args.table, "utf8"));
  const res = await fetch(lib.URLS.table, {
    cache: "no-store",
    headers: {
      "User-Agent": lib.USER_AGENT,
      Accept: "application/json",
      "Cache-Control": "no-cache",
    },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${lib.URLS.table}`);
  return res.json();
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const html = fs.readFileSync(args.html, "utf8");
  const resorts = lib.extractResorts(html);
  const table = await loadTable(args);
  const overrides = fs.existsSync(args.overrides)
    ? JSON.parse(fs.readFileSync(args.overrides, "utf8"))
    : {};
  const doc = lib.buildLinksDocument({
    resorts,
    table,
    overrides,
    generatedAt: lib.formatJst(new Date()),
  });
  if (doc.ignored_overrides.length) {
    for (const item of doc.ignored_overrides) {
      console.error(`上書きを無視しました。積雪観測所に無い id です: resort ${item.resort_id} → ${item.station_id}`);
    }
  }
  const summary = lib.summarizeLinks(doc);
  const stored = {
    meta: doc.meta,
    generated_at: doc.generated_at,
    summary: {
      resort_count: summary.resort_count,
      usable_false: summary.usable_false,
      dist_p50_km: summary.dist_p50_km,
      dist_p90_km: summary.dist_p90_km,
      dist_max_km: summary.dist_max_km,
    },
    links: doc.links,
  };
  lib.writeJsonAtomic(args.out, stored);
  console.log(JSON.stringify(summary, null, 2));
}

main().catch((err) => {
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
