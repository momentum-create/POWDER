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

function main() {
  for (const p of [spec, lib]) {
    if (!fs.existsSync(p)) {
      console.error("check-decision-card-spec: missing", p);
      process.exit(1);
    }
  }
  const html = fs.readFileSync(ja, "utf8");
  if (/DECISION_CARD_TOP_ENABLED\s*=\s*true/.test(html)) {
    console.error("check-decision-card-spec: DECISION_CARD_TOP_ENABLED must stay false until 3.x wiring");
    process.exit(1);
  }
  if (/buildDecisionCardModel\s*\(/.test(html)) {
    console.error("check-decision-card-spec: do not call buildDecisionCardModel from index.html yet");
    process.exit(1);
  }
  const libs = [
    "scripts/lib/target-day.js",
    "scripts/lib/safe-dom.js",
    "scripts/lib/decision-morning-wind.js",
    "scripts/lib/observed-overnight-display.js",
    "scripts/lib/top-favorites-compare.js",
    "scripts/lib/jma-vpfd-wind.js",
    "scripts/lib/dialog-a11y.js",
  ];
  for (const rel of libs) {
    if (!fs.existsSync(path.join(root, rel))) {
      console.error("check-decision-card-spec: missing", rel);
      process.exit(1);
    }
  }
  console.log("check-decision-card-spec: OK (spec + lib, TOP not wired)");
}

main();