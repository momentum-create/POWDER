#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { extractResortsFromHtml } = require("../lib/extract-resorts.js");
const ResortLivecam = require("../lib/resort-livecam.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const htmlPath = path.join(root, "index.html");
const livePath = path.join(root, "data", "resort-livecams.json");

function main() {
  const resorts = extractResortsFromHtml(fs.readFileSync(htmlPath, "utf8"));
  const idSet = new Set(resorts.map((r) => String(r.id)));
  const doc = JSON.parse(fs.readFileSync(livePath, "utf8"));
  const map = ResortLivecam.mapFromDoc(doc);
  const errors = [];

  for (const key of Object.keys(map)) {
    if (!idSet.has(key)) errors.push(`unknown resort id ${key}`);
    const entry = map[key];
    const url = entry && entry.url;
    const safe = ResortLivecam.safeHttpUrl(url);
    if (!safe || !safe.startsWith("https://")) errors.push(`id ${key}: https url required`);
    if (safe) {
      try {
        const host = new URL(safe).hostname;
        if (ResortLivecam.hostBlocked(host) && !entry.allow_youtube) {
          errors.push(`id ${key}: blocked host ${host}`);
        }
      } catch (_) {
        errors.push(`id ${key}: invalid url`);
      }
    }
    if (!entry.verified_at) errors.push(`id ${key}: missing verified_at`);
    if (entry.provider === "weathernews") {
      try {
        const host = new URL(safe).hostname;
        if (host !== "weathernews.jp" && !host.endsWith(".weathernews.jp")) {
          errors.push(`id ${key}: weathernews provider requires weathernews.jp host`);
        }
      } catch (_) {
        /* url checked above */
      }
    }
    if (entry.provider === "skiday") {
      try {
        const host = new URL(safe).hostname;
        if (host !== "skiday.app") errors.push(`id ${key}: skiday provider requires skiday.app host`);
      } catch (_) {
        /* url checked above */
      }
    }
  }

  if (errors.length) {
    console.error("check-resort-livecams: FAIL");
    errors.forEach((e) => console.error("  " + e));
    process.exit(1);
  }
  console.log(`check-resort-livecams: OK (${Object.keys(map).length} entries)`);
}

main();