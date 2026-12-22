/**
 * Open-Meteo elevation + 手動オーバーライドで snow_repr_elev_m を data/resort-snow-metadata.json に書く。
 * 登録 top が地表 DEM より 100m+ 低い場合は max(top, terrain) を採用。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const htmlPath = path.join(root, "index.html");
const overridesPath = path.join(root, "data", "resort-elevation-overrides.json");
const outPath = path.join(root, "data", "resort-snow-metadata.json");

const MANUAL = {
  栂池高原スキー場: { top: 1704, base: 950, source: "snowline.jp" },
  "横手山・渋峠スキー場": { top: 2307, base: 1705, source: "shigakogen-ski.or.jp" },
  "ニセコ東急 グラン・ヒラフ": { top: 1200, base: 260, source: "snowline.jp" },
  苗場スキー場: { top: 1789, base: 900, source: "princehotels.co.jp" },
  奥志賀高原スキー場: { top: 1600, base: 1200, source: "manual-estimate" },
  草津温泉スキー場: { top: 1200, base: 700, source: "manual-estimate" },
};

function extractResorts(html) {
  const startMarker = "const RESORTS = ";
  const startIdx = html.indexOf(startMarker);
  let pos = startIdx + startMarker.length;
  let depth = 1;
  pos++;
  while (pos < html.length && depth > 0) {
    const ch = html[pos];
    if (ch === "[" || ch === "{") depth++;
    else if (ch === "]" || ch === "}") depth--;
    pos++;
  }
  return JSON.parse(html.slice(startIdx + startMarker.length, pos));
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function fetchElevBatch(chunk) {
  const u =
    "https://api.open-meteo.com/v1/elevation?latitude=" +
    chunk.map((r) => r.lat).join(",") +
    "&longitude=" +
    chunk.map((r) => r.lng).join(",");
  const j = await (await fetch(u)).json();
  if (!j.elevation) throw new Error(j.reason || "no elevation");
  return j.elevation;
}

async function main() {
  const resorts = extractResorts(fs.readFileSync(htmlPath, "utf8"));
  const manualByName = MANUAL;
  let fileOverrides = {};
  if (fs.existsSync(overridesPath)) {
    fileOverrides = JSON.parse(fs.readFileSync(overridesPath, "utf8"));
  }
  const terrain = [];
  for (let i = 0; i < resorts.length; i += 100) {
    const chunk = resorts.slice(i, i + 100);
    terrain.push(...(await fetchElevBatch(chunk)));
    await sleep(1200);
  }
  const out = {
    meta: {
      generated_at: new Date().toISOString(),
      note: "snow_repr_elev_m は API 天気リクエストと表示用。手動・terrain 補正あり。",
    },
    resorts: {},
  };
  resorts.forEach((r, i) => {
    const ground = Math.round(terrain[i]);
    const regTop = r.elevation?.top;
    const manual = manualByName[r.name] || fileOverrides[String(r.id)];
    let repr = regTop;
    let source = "registered.top";
    if (manual && manual.top != null) {
      repr = manual.top;
      source = manual.source || "override";
    } else if (regTop != null && ground - regTop > 100) {
      repr = Math.max(regTop, ground);
      source = "terrain-at-pin";
    }
    out.resorts[String(r.id)] = {
      snow_lat: r.lat,
      snow_lng: r.lng,
      snow_repr_elev_m: repr,
      terrain_elev_m: ground,
      source,
    };
  });
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");
  console.error("Wrote", outPath, Object.keys(out.resorts).length, "resorts");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
