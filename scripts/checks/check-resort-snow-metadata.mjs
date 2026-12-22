#!/usr/bin/env node
/**
 * Phase 2.8: RESORTS embed vs data/resort-snow-metadata.json
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { extractResortsFromHtml } = require("../lib/extract-resorts.js");
const { resortsMapFromMetadataDoc, snowReprElevM } = require("../lib/resort-snow-metadata.js");

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..", "..");
const htmlPath = path.join(root, "index.html");
const metaPath = path.join(root, "data", "resort-snow-metadata.json");

const COORD_EPS = 0.0002;
const REPR_TOP_WARN_M = 250;

function main() {
  const html = fs.readFileSync(htmlPath, "utf8");
  const resorts = extractResortsFromHtml(html);
  const doc = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const map = resortsMapFromMetadataDoc(doc);

  const errors = [];
  const warns = [];

  if (Object.keys(map).length !== resorts.length) {
    errors.push(`count mismatch meta=${Object.keys(map).length} RESORTS=${resorts.length}`);
  }

  for (const r of resorts) {
    const key = String(r.id);
    const entry = map[key];
    if (!entry) {
      errors.push(`missing metadata for id ${r.id} ${r.name}`);
      continue;
    }
    if (typeof entry.snow_lat === "number" && Math.abs(entry.snow_lat - r.lat) > COORD_EPS) {
      errors.push(`snow_lat mismatch id ${r.id}`);
    }
    if (typeof entry.snow_lng === "number" && Math.abs(entry.snow_lng - r.lng) > COORD_EPS) {
      errors.push(`snow_lng mismatch id ${r.id}`);
    }
    const repr = snowReprElevM(r, map);
    if (repr == null || repr <= 0) {
      errors.push(`snow_repr_elev_m missing id ${r.id}`);
    }
    const regTop = r.elevation?.top;
    if (
      typeof regTop === "number" &&
      typeof repr === "number" &&
      Math.abs(repr - regTop) > REPR_TOP_WARN_M &&
      entry.source === "registered.top"
    ) {
      warns.push(`id ${r.id}: repr ${repr}m vs registered.top ${regTop}m (check override)`);
    }
  }

  for (const key of Object.keys(map)) {
    if (!resorts.some((r) => String(r.id) === key)) {
      errors.push(`stale metadata key ${key}`);
    }
  }

  if (warns.length) {
    console.warn(`check-resort-snow-metadata: ${warns.length} repr/top warnings (first 5):`);
    warns.slice(0, 5).forEach((w) => console.warn("  " + w));
  }
  if (errors.length) {
    console.error("check-resort-snow-metadata: FAIL");
    errors.forEach((e) => console.error("  " + e));
    process.exit(1);
  }
  console.log(
    `check-resort-snow-metadata: OK (${resorts.length} resorts, generated ${doc.meta?.generated_at || "?"})`,
  );
}

main();