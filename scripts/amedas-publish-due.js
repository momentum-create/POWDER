/**
 * update-amedas-snow.yml 用: main へ最新値を載せるかを決めて、PUBLISH=0|1 と REASON=... を標準出力に出す。
 * 使い方: node scripts/amedas-publish-due.js <前回の latest.json> <今回の latest.json> <イベント名>
 * 判定は scripts/lib/amedas-snow.js の decidePublish。
 */
"use strict";

const fs = require("fs");
const lib = require("./lib/amedas-snow");

function readJson(p) {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

const [prevPath, nextPath, event] = process.argv.slice(2);
const d = lib.decidePublish({ event: event || "", prev: readJson(prevPath), next: readJson(nextPath) });
process.stdout.write(`PUBLISH=${d.publish ? 1 : 0}\nREASON=${d.reason}\n`);
