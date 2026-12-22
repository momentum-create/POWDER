/**
 * リゾート座標 → 気象庁 class10（地域予報）コードを data/resort-jma-class10.json に書く。
 */
"use strict";

const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const htmlPath = path.join(root, "index.html");
const outPath = path.join(root, "data", "resort-jma-class10.json");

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

async function main() {
  const resorts = extractResorts(fs.readFileSync(htmlPath, "utf8"));
  const area = await (await fetch("https://www.jma.go.jp/bosai/common/const/area.json")).json();
  const class20s = area.class20s;
  const class15 = area.class15s;
  const class10 = area.class10s;
  const out = { meta: { generated_at: new Date().toISOString() }, resorts: {} };
  let ok = 0;
  for (const r of resorts) {
    let class10Code = null;
    let areaName = null;
    try {
      const geo = await (
        await fetch(
          `https://mreversegeocoder.gsi.go.jp/reverse-geocoder/LonLatToAddress?lat=${r.lat}&lon=${r.lng}`,
        )
      ).json();
      const muni = String(geo.results?.muniCd || "").padStart(5, "0");
      const c20 = Object.keys(class20s).find((k) => k.startsWith(muni)) || muni + "00";
      const c15 = class20s[c20] ? class20s[c20].parent : null;
      const c10 = c15 && class15[c15] ? class15[c15].parent : null;
      if (c10 && class10[c10]) {
        class10Code = c10;
        areaName = class10[c10].name;
        ok++;
      }
    } catch (_) {
      /* skip */
    }
    out.resorts[String(r.id)] = { class10: class10Code, areaName };
    await new Promise((res) => setTimeout(res, 80));
  }
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + "\n", "utf8");
  console.error("Wrote", outPath, ok, "/", resorts.length);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});