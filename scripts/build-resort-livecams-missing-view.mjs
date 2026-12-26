#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const { extractResortsFromHtml } = require("./lib/extract-resorts.js");
const ResortLivecam = require("./lib/resort-livecam.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const missingJson = path.join(root, "data", "resort-livecams-missing.json");
const outHtml = path.join(root, "data", "resort-livecams-missing.html");

function esc(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;");
}

function main() {
  const htmlPath = path.join(root, "index.html");
  const resorts = extractResortsFromHtml(fs.readFileSync(htmlPath, "utf8"));
  const map = ResortLivecam.mapFromDoc(JSON.parse(fs.readFileSync(path.join(root, "data", "resort-livecams.json"), "utf8")));
  const missing = resorts
    .filter((r) => !ResortLivecam.urlFor(r.id, map))
    .map((r) => ({ id: r.id, name: r.name, pref: r.pref }))
    .sort((a, b) => a.pref.localeCompare(b.pref, "ja") || a.id - b.id);

  const doc = {
    meta: {
      generated_at: new Date().toISOString(),
      total: resorts.length,
      with_camera: resorts.length - missing.length,
      missing: missing.length,
    },
    missing,
  };
  fs.writeFileSync(missingJson, JSON.stringify(doc, null, 2) + "\n", "utf8");

  const prefCounts = {};
  for (const r of missing) prefCounts[r.pref] = (prefCounts[r.pref] || 0) + 1;
  const prefs = Object.keys(prefCounts).sort((a, b) => a.localeCompare(b, "ja"));

  const prefOptions = prefs
    .map((p) => `<option value="${esc(p)}">${esc(p)} (${prefCounts[p]})</option>`)
    .join("");

  const page = `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>ゲレンデライブカメラ未掲載 — JAPOWSERCH</title>
<style>
:root{color-scheme:light dark;--border:#8884}
*{box-sizing:border-box}
body{font-family:system-ui,sans-serif;margin:0;padding:16px 20px 48px;line-height:1.45}
.wrap{max-width:1100px;margin:0 auto}
h1{font-size:1.3rem;margin:0 0 6px}
.meta{font-size:14px;opacity:.8;margin:0 0 16px}
.toolbar{display:flex;flex-wrap:wrap;gap:12px;margin-bottom:14px;align-items:center}
.toolbar label{font-size:14px;display:flex;gap:6px;align-items:center}
.toolbar input,.toolbar select{font-size:14px;padding:8px 10px}
table{width:100%;border-collapse:collapse;font-size:13px}
th,td{border-bottom:1px solid var(--border);padding:7px 10px;text-align:left}
th{position:sticky;top:0;background:canvas;z-index:1}
tbody tr:hover{background:color-mix(in srgb,canvasText 6%,canvas)}
.id{width:56px;opacity:.7;font-variant-numeric:tabular-nums}
.pref{width:96px;white-space:nowrap}
</style>
</head>
<body>
<div class="wrap">
<h1>ゲレンデライブカメラ未掲載（全${doc.meta.missing}件）</h1>
<p class="meta">RESORTS ${doc.meta.total}件中、サイトにリンクを付けていないスキー場一覧（${doc.meta.with_camera}件は掲載済み）。</p>
<div class="toolbar">
<label>検索<input type="search" id="q" placeholder="id・場名・県" autofocus></label>
<label>県<select id="pref"><option value="">すべて</option>${prefOptions}</select></label>
<span id="shown" class="meta"></span>
</div>
<table>
<thead><tr><th>id</th><th>県</th><th>スキー場</th></tr></thead>
<tbody id="tb"></tbody>
</table>
</div>
<script type="application/json" id="payload">${JSON.stringify(missing)}</script>
<script>
const DATA=JSON.parse(document.getElementById("payload").textContent);
const tb=document.getElementById("tb"), q=document.getElementById("q"), pref=document.getElementById("pref"), shown=document.getElementById("shown");
function esc(s){const d=document.createElement("div");d.textContent=s;return d.innerHTML;}
function render(){
  const needle=(q.value||"").trim().toLowerCase();
  const p=pref.value;
  const rows=DATA.filter(r=>{
    if(p&&r.pref!==p)return false;
    if(!needle)return true;
    return String(r.id).includes(needle)||r.name.toLowerCase().includes(needle)||r.pref.includes(needle);
  });
  tb.innerHTML=rows.map(r=>'<tr><td class="id">'+r.id+'</td><td class="pref">'+esc(r.pref)+'</td><td>'+esc(r.name)+'</td></tr>').join("");
  shown.textContent=rows.length+" 件表示";
}
q.oninput=render;pref.onchange=render;render();
</script>
</body>
</html>
`;

  fs.writeFileSync(outHtml, page, "utf8");
  console.log(`wrote ${path.relative(root, missingJson)}`);
  console.log(`wrote ${path.relative(root, outHtml)}`);
}

main();