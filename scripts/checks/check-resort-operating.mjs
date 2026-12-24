#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const ResortOperatingDisplay = require("../lib/resort-operating-display.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const opPath = path.join(root, "data", "resort-operating.json");

function main() {
  const doc = JSON.parse(fs.readFileSync(opPath, "utf8"));
  const cache = {};
  for (const k of Object.keys(doc)) {
    if (k.startsWith("_")) continue;
    cache[k] = doc[k];
    cache[Number(k)] = doc[k];
  }
  const tate = { id: 353, name: "立山山岳スキー場" };
  const dec = new Date("2026-12-24T12:00:00+09:00");
  if (ResortOperatingDisplay.isRankingOperatingEligible(tate, cache, dec)) {
    console.error("check-resort-operating: Tateyama 353 must be off-season on Dec 24");
    process.exit(1);
  }
  console.log("check-resort-operating: OK (353 excluded Dec 24)");
}

main();