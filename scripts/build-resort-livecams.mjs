#!/usr/bin/env node
/**
 * Write data/resort-livecams.json from official URLs + Weathernews ski cameras.
 * Re-run after adding entries to VERIFIED_LIVECAMS below.
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";
import { fetchWeathernewsLivecamMap } from "./lib/weathernews-livecam.js";
import { skidayLivecamMapForResorts } from "./lib/skiday-livecam.js";
import { fetchJapowOfficialLivecamMap } from "./lib/japow-now-livecam.js";

const require = createRequire(import.meta.url);
const { extractResortsFromHtml } = require("./lib/extract-resorts.js");
const ResortLivecam = require("./lib/resort-livecam.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const htmlPath = path.join(root, "index.html");
const outPath = path.join(root, "data", "resort-livecams.json");
const discoveredPath = path.join(root, "data", "discovered-official-livecams.json");

const VERIFIED = "2026-12-26";

/**
 * id -> official live camera page (HEAD-checked or official site path).
 * Expand via scripts/build-resort-livecams.mjs --probe (optional).
 * @type {Record<number, string>}
 */
const VERIFIED_LIVECAMS = {
  17: "https://annupuri.info/winter/livecamera/",
  22: "https://rusutsu.com/live-mountain-cams/",
  54: "https://www.princehotels.co.jp/ski/furano/livecamera/",
  109: "https://www.appi.co.jp/live-camera/",
  130: "https://www.eboshi.co.jp/livecamera/",
  151: "https://zaomountainresort.com/live-camera/",
  172: "https://zaomountainresort.com/live-camera/",
  202: "https://www.oze-iwakura.co.jp/ski/slopeguide/live/",
  205: "https://www.princehotels.co.jp/ski/mt-t/livecamera/",
  253: "https://www.togakusi.com/ski/?page_id=2601",
  255: "https://nozawaski.com/livecamera/",
  275: "https://www.blanche-ski.com/livecamera/",
  296: "https://www.hakubaescal.com/live-camera/",
  299: "https://www.happo-one.jp/livecamera/",
  301: "https://www.hakunori.com/live-camera/",
  324: "https://www.princehotels.co.jp/ski/kagura/livecamera/",
  323: "https://www.princehotels.co.jp/ski/naeba/livecamera/",
  325: "https://www.princehotels.co.jp/ski/naeba/livecamera/",
  339: "https://www.princehotels.co.jp/ski/myoko/livecamera/",
  376: "https://www.biwako-valley.com/livecamera/",
  115: "https://www.princehotels.co.jp/ski/shizukuishi/livecamera/",
};

function addEntry(resortsOut, idSet, errors, id, url, extra) {
  if (!idSet.has(id)) {
    errors.push(`unknown resort id ${id}`);
    return;
  }
  const safe = ResortLivecam.safeHttpUrl(url);
  if (!safe) {
    errors.push(`bad url id ${id}`);
    return;
  }
  try {
    const host = new URL(safe).hostname;
    if (ResortLivecam.hostBlocked(host)) errors.push(`blocked host id ${id} ${host}`);
  } catch (_) {
    errors.push(`url parse id ${id}`);
    return;
  }
  resortsOut[String(id)] = { url: safe, verified_at: VERIFIED, ...extra };
}

async function main() {
  const noFetch = process.argv.includes("--no-fetch");
  const resorts = extractResortsFromHtml(fs.readFileSync(htmlPath, "utf8"));
  const idSet = new Set(resorts.map((r) => r.id));
  const resortsOut = {};
  const errors = [];

  for (const [idStr, url] of Object.entries(VERIFIED_LIVECAMS)) {
    addEntry(resortsOut, idSet, errors, Number(idStr), url, { provider: "official" });
  }

  const DISCOVERED_URL_RE =
    /livecamera|live-camera|live_cam|livecam|\/camera\/|\/cam\d|live\.html|live_camera/i;
  const DISCOVERED_DENY_RE = /error\.html|harumslot|nap-camp|snova\d/i;
  if (fs.existsSync(discoveredPath)) {
    const discovered = JSON.parse(fs.readFileSync(discoveredPath, "utf8")).resorts || {};
    for (const [idStr, info] of Object.entries(discovered)) {
      const id = Number(idStr);
      if (resortsOut[String(id)]) continue;
      if (!info?.url) continue;
      if (DISCOVERED_DENY_RE.test(info.url)) continue;
      if (!DISCOVERED_URL_RE.test(info.url) && info.source !== "override" && info.source !== "manual")
        continue;
      addEntry(resortsOut, idSet, errors, id, info.url, { provider: "official", discovered: true });
    }
  }

  if (!noFetch) {
    try {
      const japowMap = await fetchJapowOfficialLivecamMap(resorts);
      for (const [idStr, info] of Object.entries(japowMap)) {
        const id = Number(idStr);
        if (resortsOut[String(id)]) continue;
        addEntry(resortsOut, idSet, errors, id, info.url, {
          provider: "official",
          discovered: true,
          japow_slug: info.slug,
          japow_label: info.label,
        });
      }
    } catch (e) {
      errors.push(`japow-now discovery failed: ${e.message || e}`);
    }
  }

  const skidayMap = skidayLivecamMapForResorts(resorts);
  for (const [idStr, info] of Object.entries(skidayMap)) {
    const id = Number(idStr);
    if (resortsOut[String(id)]) continue;
    addEntry(resortsOut, idSet, errors, id, info.url, {
      provider: "skiday",
      skiday_slug: info.slug,
      skiday_label: info.label,
    });
  }

  let wniMap = {};
  if (!noFetch) {
    try {
      wniMap = await fetchWeathernewsLivecamMap(resorts);
    } catch (e) {
      errors.push(`weathernews fetch failed: ${e.message || e}`);
    }
  }

  for (const [idStr, info] of Object.entries(wniMap)) {
    const id = Number(idStr);
    if (resortsOut[String(id)]) continue;
    addEntry(resortsOut, idSet, errors, id, info.url, {
      provider: "weathernews",
      wni_name: info.wniName,
    });
  }

  if (errors.length) {
    console.error("build-resort-livecams: FAIL");
    errors.forEach((e) => console.error("  " + e));
    process.exit(1);
  }

  const officialN = Object.values(resortsOut).filter((e) => e.provider === "official").length;
  const skidayN = Object.values(resortsOut).filter((e) => e.provider === "skiday").length;
  const wniN = Object.values(resortsOut).filter((e) => e.provider === "weathernews").length;

  const doc = {
    meta: {
      generated_at: new Date().toISOString(),
      note:
        "優先順: 公式 → SKIDAY設置カメラ（skiday.app）→ Weathernewsソラカメ。道路・登山口のみは除外",
    },
    resorts: resortsOut,
  };
  fs.writeFileSync(outPath, JSON.stringify(doc, null, 2) + "\n", "utf8");
  console.log(
    `build-resort-livecams: wrote ${Object.keys(resortsOut).length} resorts (official ${officialN}, skiday ${skidayN}, weathernews ${wniN}) -> ${path.relative(root, outPath)}`,
  );
}

main();