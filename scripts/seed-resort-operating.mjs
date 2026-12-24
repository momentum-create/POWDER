#!/usr/bin/env node
/**
 * RESORTS の openDate/closeDate と resort-operating-overrides.json から
 * data/resort-operating.json を生成する。
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { extractResortsFromHtml } = require("./lib/extract-resorts.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const htmlPath = path.join(root, "index.html");
const overridesPath = path.join(root, "data", "resort-operating-overrides.json");
const outPath = path.join(root, "data", "resort-operating.json");

/** 関東・新潟・長野：公式未確認の仮シーズン（除外しない） */
const PROVISIONAL_REGIONS = new Set(["kanto", "niigata", "nagano"]);
const PROVISIONAL = { open: "12-01", close: "04-05", verified: false, source: "provisional-default-winter" };

function normMd(s) {
  if (!s) return null;
  const m = String(s).trim().match(/^(\d{1,2})[-/](\d{1,2})$/);
  if (!m) return null;
  return `${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
}

function main() {
  const resorts = extractResortsFromHtml(fs.readFileSync(htmlPath, "utf8"));
  let overrides = {};
  if (fs.existsSync(overridesPath)) {
    overrides = JSON.parse(fs.readFileSync(overridesPath, "utf8"));
    delete overrides._comment;
  }

  const out = {
    _meta: {
      generated_at: new Date().toISOString(),
      note: "verified:true かつ期間外のみ TOP ランキング除外。verified:false は表示用のみ。",
    },
  };

  for (const r of resorts) {
    const id = String(r.id);
    if (overrides[id]) {
      const o = overrides[id];
      out[id] = {
        open: normMd(o.open) || o.open,
        close: normMd(o.close) || o.close,
        verified: o.verified !== false,
        source_url: o.source_url || o.source || null,
        note: o.note || null,
      };
      continue;
    }
    const embedOpen = normMd(r.openDate);
    const embedClose = normMd(r.closeDate);
    if (embedOpen && embedClose) {
      out[id] = {
        open: embedOpen,
        close: embedClose,
        verified: true,
        source_url: r.url || null,
        note: "RESORTS.openDate/closeDate",
      };
      continue;
    }
    if (PROVISIONAL_REGIONS.has(r.region)) {
      out[id] = {
        open: PROVISIONAL.open,
        close: PROVISIONAL.close,
        verified: false,
        source: PROVISIONAL.source,
        note: "要公式確認。ランキング除外には使わない",
      };
    }
  }

  fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");
  const n = Object.keys(out).filter((k) => !k.startsWith("_")).length;
  console.error("Wrote", outPath, n, "entries");
}

main();