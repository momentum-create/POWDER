/**
 * 時間アーカイブ（snapshots）から、画面用の data/amedas-snow-hourly.json を作る。
 * 使い方: node scripts/build-amedas-hourly.js --snapshots <snapshots の親ディレクトリ> [--hours 48]
 * 最新の観測時刻は data/amedas-snow-latest.json の observed_at を使う。作れなければ既存ファイルは変えない。
 */
"use strict";

const fs = require("fs");
const path = require("path");
const lib = require("./lib/amedas-snow");

const ROOT = path.join(__dirname, "..");

function arg(name, fallback) {
  const i = process.argv.indexOf(name);
  return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : fallback;
}

function main() {
  const snapshotsRoot = arg("--snapshots", "");
  const hours = Number(arg("--hours", "48"));
  if (!snapshotsRoot) throw new Error("--snapshots が必要です");
  const latest = lib.loadJsonIfExists(path.join(ROOT, "data", "amedas-snow-latest.json"));
  const links = lib.loadJsonIfExists(path.join(ROOT, "data", "amedas-snow-links.json"));
  if (!latest || !latest.observed_at) throw new Error("data/amedas-snow-latest.json がありません");
  if (!links) throw new Error("data/amedas-snow-links.json がありません");
  const doc = lib.buildHourlyDoc({
    snapshotsRoot,
    observedAt: latest.observed_at,
    generatedAt: lib.formatJst(new Date()),
    stationIds: lib.usableStationIds(links),
    hours,
  });
  if (doc.snapshots_found === 0) {
    console.log("スナップショットが1件もないため、amedas-snow-hourly.json は書き換えません。");
    return;
  }
  lib.writeJsonAtomic(path.join(ROOT, "data", "amedas-snow-hourly.json"), doc);
  const ids = Object.keys(doc.stations).length;
  console.log(`amedas-snow-hourly.json: ${ids} 観測点 × ${doc.hours} 時間（スナップショット ${doc.snapshots_found} 件）`);
}

try {
  main();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
