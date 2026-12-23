#!/usr/bin/env node
/** Phase 3.0: spec + lib present; TOP must not auto-enable card yet. */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..", "..");
const spec = path.join(root, "docs", "DECISION-CARD-SPEC.md");
const lib = path.join(root, "scripts", "lib", "decision-card-display.js");
const ja = path.join(root, "index.html");
const en = path.join(root, "ski-powder-hunter-en.html");

function assertTopGated(html, label) {
  if (/DECISION_CARD_TOP_ENABLED\s*=\s*true/.test(html)) {
    console.error(`check-decision-card-spec: DECISION_CARD_TOP_ENABLED must stay false (${label})`);
    process.exit(1);
  }
  if (!/DECISION_CARD_TOP_ENABLED\s*=\s*false/.test(html)) {
    console.error(`check-decision-card-spec: missing DECISION_CARD_TOP_ENABLED = false (${label})`);
    process.exit(1);
  }
  if (!/scripts\/lib\/decision-card-display\.js/.test(html)) {
    console.error(`check-decision-card-spec: load decision-card-display.js (${label})`);
    process.exit(1);
  }
  if (!/scripts\/lib\/top-decision-card\.js/.test(html)) {
    console.error(`check-decision-card-spec: load top-decision-card.js (${label})`);
    process.exit(1);
  }
  if (!/function buildTopCardDecisionHtml/.test(html)) {
    console.error(`check-decision-card-spec: missing buildTopCardDecisionHtml (${label})`);
    process.exit(1);
  }
  if (/buildDecisionCardModel\s*\(/.test(html)) {
    console.error(`check-decision-card-spec: do not call buildDecisionCardModel from ${label}`);
    process.exit(1);
  }
}

function main() {
  for (const p of [spec, lib]) {
    if (!fs.existsSync(p)) {
      console.error("check-decision-card-spec: missing", p);
      process.exit(1);
    }
  }
  assertTopGated(fs.readFileSync(ja, "utf8"), "index.html");
  assertTopGated(fs.readFileSync(en, "utf8"), "ski-powder-hunter-en.html");
  const libs = [
    "scripts/lib/target-day.js",
    "scripts/lib/safe-dom.js",
    "scripts/lib/decision-morning-wind.js",
    "scripts/lib/observed-overnight-display.js",
    "scripts/lib/top-favorites-compare.js",
    "scripts/lib/jma-vpfd-wind.js",
    "scripts/lib/dialog-a11y.js",
    "scripts/lib/resort-search-match.js",
  ];
  for (const rel of libs) {
    if (!fs.existsSync(path.join(root, rel))) {
      console.error("check-decision-card-spec: missing", rel);
      process.exit(1);
    }
  }
  console.log("check-decision-card-spec: OK (spec + lib, TOP gated off)");
}

main();