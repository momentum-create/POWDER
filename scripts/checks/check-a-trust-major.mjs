#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const idsPath = path.join(root, "data", "a-trust-major-ids.json");
const opPath = path.join(root, "data", "resort-operating.json");

const { ids } = JSON.parse(fs.readFileSync(idsPath, "utf8"));
const op = JSON.parse(fs.readFileSync(opPath, "utf8"));

let fail = 0;
for (const id of ids) {
  const e = op[String(id)];
  if (!e) {
    console.error(`check-a-trust-major: missing operating entry ${id}`);
    fail++;
    continue;
  }
  if (!e.verified) {
    console.error(`check-a-trust-major: id ${id} not verified`);
    fail++;
  }
  if (!e.source_url) {
    console.error(`check-a-trust-major: id ${id} missing source_url`);
    fail++;
  }
}

if (ids.length < 30) {
  console.error(`check-a-trust-major: expected 30 ids, got ${ids.length}`);
  fail++;
}

if (fail) process.exit(1);
console.log(`check-a-trust-major: OK (${ids.length} resorts verified)`);