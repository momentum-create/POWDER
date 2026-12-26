#!/usr/bin/env node
/** Validate OFFICIAL_OVERRIDES from discover script and write discovered-official-livecams.json */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const ResortLivecam = require("./lib/resort-livecam.js");
const { extractResortsFromHtml } = require("./lib/extract-resorts.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const discoverPath = path.join(root, "scripts", "discover-resort-livecam-official.mjs");
const outPath = path.join(root, "data", "discovered-official-livecams.json");

const src = fs.readFileSync(discoverPath, "utf8");
const block = src.match(/const OFFICIAL_OVERRIDES = \{([\s\S]*?)\};/);
if (!block) {
  console.error("OFFICIAL_OVERRIDES not found");
  process.exit(1);
}
const overrides = Function(`return ({${block[1]}});`)();

const resorts = extractResortsFromHtml(fs.readFileSync(path.join(root, "index.html"), "utf8"));
const byId = new Map(resorts.map((r) => [r.id, r]));
const UA = "JAPOWSERCH-livecam-seed/1.0";

async function okUrl(url) {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
    if (!res.ok) return false;
    const html = (await res.text()).slice(0, 200000);
    const final = res.url;
    if (/livecamera|live-camera|live_cam|livecam/i.test(final)) return true;
    return /ライブカメラ|live\s*camera|livecamera|live-cam|webcam|\.m3u8|youtube\.com\/embed/i.test(html);
  } catch {
    return false;
  }
}

async function main() {
  const resortsOut = {};
  const fails = [];
  const entries = Object.entries(overrides);
  for (const [idStr, url] of entries) {
    const id = Number(idStr);
    const r = byId.get(id);
    if (!r) {
      fails.push(`unknown id ${id}`);
      continue;
    }
    const safe = ResortLivecam.safeHttpUrl(url);
    if (!safe) {
      fails.push(`bad url id ${id}`);
      continue;
    }
    if (!(await okUrl(safe))) {
      fails.push(`no livecam hint id ${id} ${url}`);
      continue;
    }
    resortsOut[idStr] = {
      url: safe,
      source: "override",
      name: r.name,
      discovered_at: new Date().toISOString().slice(0, 10),
    };
    process.stdout.write(".");
  }
  console.log(`\nseed: ${Object.keys(resortsOut).length}/${entries.length} ok`);
  if (fails.length) {
    console.error("seed failures:");
    fails.forEach((f) => console.error("  " + f));
  }
  fs.writeFileSync(
    outPath,
    JSON.stringify({ meta: { updated_at: new Date().toISOString(), source: "overrides" }, resorts: resortsOut }, null, 2) +
      "\n",
    "utf8",
  );
  process.exit(fails.length ? 1 : 0);
}

main();