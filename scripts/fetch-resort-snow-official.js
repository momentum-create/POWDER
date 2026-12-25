/**
 * ゲレンデ公式ページから積雪深を取得し data/resort-snow.json を更新する（フェーズ1 A4）。
 * 設定: data/resort-snow-fetchers.json の fetchers[resortId] = { url, pattern, depth_group? }
 * pattern: RegExp 文字列。例 "積雪[：:]*\\s*(\\d+)\\s*cm"
 *
 * 用法: node scripts/fetch-resort-snow-official.js [--dry-run]
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const FETCHERS = path.join(ROOT, "data", "resort-snow-fetchers.json");
const OUT = path.join(ROOT, "data", "resort-snow.json");
const USER_AGENT = "Japowsearch/1.0 (resort-snow-fetch; +https://japowsearch.com)";

function todayJst() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tokyo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

async function fetchOne(id, cfg) {
  const res = await fetch(cfg.url, {
    headers: { "User-Agent": USER_AGENT, Accept: "text/html" },
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${cfg.url}`);
  const html = await res.text();
  const re = new RegExp(cfg.pattern, cfg.flags || "i");
  const m = html.match(re);
  if (!m) return null;
  const g = cfg.depth_group != null ? cfg.depth_group : 1;
  const n = parseInt(m[g], 10);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

async function main() {
  const dry = process.argv.includes("--dry-run");
  if (!fs.existsSync(FETCHERS)) {
    console.error("resort-snow-fetchers.json がありません");
    process.exit(1);
  }
  const spec = JSON.parse(fs.readFileSync(FETCHERS, "utf8"));
  const fetchers = spec.fetchers || {};
  const ids = Object.keys(fetchers);
  if (ids.length === 0) {
    console.error("fetchers が空です。data/resort-snow-fetchers.json に resortId を追加してください。");
    process.exit(0);
  }
  let existing = {};
  if (fs.existsSync(OUT)) {
    try {
      existing = JSON.parse(fs.readFileSync(OUT, "utf8"));
    } catch {
      existing = {};
    }
  }
  const updated = { ...existing };
  const today = todayJst();
  for (const id of ids) {
    const cfg = fetchers[id];
    if (!cfg || !cfg.url || !cfg.pattern) continue;
    try {
      const depth = await fetchOne(id, cfg);
      if (depth == null) {
        console.error(`skip ${id}: no match`);
        continue;
      }
      if (depth === 0 && cfg.reject_zero) {
        console.error(`skip ${id}: 0cm rejected`);
        continue;
      }
      updated[id] = { depth_cm: depth, updated_at: today, source: "official-page", source_url: cfg.url };
      console.error(`ok ${id}: ${depth}cm`);
    } catch (e) {
      console.error(`fail ${id}:`, e.message || e);
    }
  }
  if (dry) {
    console.log(JSON.stringify(updated, null, 2));
    return;
  }
  fs.writeFileSync(OUT, JSON.stringify(updated, null, 2) + "\n", "utf8");
  console.error(`wrote ${OUT} (${ids.length} configured)`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});