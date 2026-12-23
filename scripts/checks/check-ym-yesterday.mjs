#!/usr/bin/env node
/** YM3: static guards for map/TOP yesterday (targetDayOffset -1). */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const ja = path.join(root, "index.html");
const en = path.join(root, "ski-powder-hunter-en.html");

const pairs = [
  [/function isYesterdayTarget/, "isYesterdayTarget"],
  [/getSnowfallForDisplay\(r\.id,-1\)/, "marker yesterday snowfall"],
  [/yesterdayView\s*\?\s*null\s*:\s*calcPowderScore/, "yesterday calcPowderScore guard"],
  [/data-offset=['"]-1['"]/, "map date rail yesterday chip"],
  [/scripts\/focus-view-ranking\.js/, "focus-view-ranking.js"],
  [/scripts\/snow-outlook\.js/, "snow-outlook.js"],
];

function checkFile(file, label) {
  const html = fs.readFileSync(file, "utf8");
  for (const [re, name] of pairs) {
    if (!re.test(html)) {
      console.error(`check-ym-yesterday: missing ${name} in ${label}`);
      process.exit(1);
    }
  }
}

function main() {
  for (const p of [
    path.join(root, "docs", "ym0-map-yesterday-spec.md"),
    path.join(root, "tests", "e2e", "map-yesterday-details.spec.ts"),
  ]) {
    if (!fs.existsSync(p)) {
      console.error("check-ym-yesterday: missing", p);
      process.exit(1);
    }
  }
  checkFile(ja, "index.html");
  checkFile(en, "ski-powder-hunter-en.html");
  console.log("check-ym-yesterday: OK");
}

main();