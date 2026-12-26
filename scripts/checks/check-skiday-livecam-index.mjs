#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { extractResortsFromHtml } = require("../lib/extract-resorts.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const indexPath = path.join(root, "data", "skiday-livecam-index.json");

function main() {
  const resorts = extractResortsFromHtml(fs.readFileSync(path.join(root, "index.html"), "utf8"));
  const idSet = new Set(resorts.map((r) => r.id));
  const doc = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  const errors = [];
  const seen = new Set();

  for (const e of doc.entries || []) {
    if (!e.slug || !/^[a-zA-Z0-9_-]+$/.test(e.slug)) errors.push(`bad slug ${e.slug}`);
    if (!e.resort_id || !idSet.has(e.resort_id)) errors.push(`unknown resort_id ${e.resort_id} (${e.slug})`);
    if (!e.label) errors.push(`missing label ${e.slug}`);
    const key = `${e.resort_id}:${e.slug}`;
    if (seen.has(key)) errors.push(`duplicate ${key}`);
    seen.add(key);
  }

  if (errors.length) {
    console.error("check-skiday-livecam-index: FAIL");
    errors.forEach((x) => console.error("  " + x));
    process.exit(1);
  }
  console.log(`check-skiday-livecam-index: OK (${doc.entries.length} entries)`);
}

main();