"use strict";

const fs = require("fs");
const path = require("path");
const test = require("node:test");
const assert = require("node:assert/strict");
const {
  resortsMapFromMetadataDoc,
  snowReprElevM,
  snowLat,
} = require("../scripts/lib/resort-snow-metadata.js");

const root = path.join(__dirname, "..");
const metaPath = path.join(root, "data", "resort-snow-metadata.json");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

function extractResorts() {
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

test("resortsMapFromMetadataDoc unwraps { resorts }", () => {
  const map = resortsMapFromMetadataDoc({ resorts: { "1": { snow_repr_elev_m: 100 } } });
  assert.equal(snowReprElevM({ id: 1, lat: 0, lng: 0 }, map), 100);
});

test("phase2.3b: JA/EN unwrap metadata and TOP label helpers", () => {
  const ja = fs.readFileSync(path.join(root, "index.html"), "utf8");
  const en = fs.readFileSync(path.join(root, "ski-powder-hunter-en.html"), "utf8");
  for (const fn of ["formatTopElevLabel", "resortSnowTopDisplayM"]) {
    assert.match(ja, new RegExp(`function ${fn}`));
    assert.match(en, new RegExp(`function ${fn}`));
  }
  const unwrap = /snowMeta\.resorts && typeof snowMeta\.resorts==="object"/;
  assert.match(ja, unwrap);
  assert.match(en, unwrap);
});

test("resort-snow-metadata.json covers all RESORTS with elev", () => {
  const doc = JSON.parse(fs.readFileSync(metaPath, "utf8"));
  const map = resortsMapFromMetadataDoc(doc);
  const resorts = extractResorts();
  assert.equal(Object.keys(map).length, resorts.length);
  for (const r of resorts) {
    const elev = snowReprElevM(r, map);
    assert.ok(elev != null && elev > 0, `id ${r.id} ${r.name}`);
    assert.equal(snowLat(r, map), r.lat);
  }
});