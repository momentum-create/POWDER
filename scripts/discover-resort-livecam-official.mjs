#!/usr/bin/env node
/**
 * Probe official sites for groomed live camera pages (missing resorts only).
 * Usage: node scripts/discover-resort-livecam-official.mjs [--write] [--limit N]
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createRequire } from "module";

const require = createRequire(import.meta.url);
const ResortLivecam = require("./lib/resort-livecam.js");
const { extractResortsFromHtml } = require("./lib/extract-resorts.js");

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const UA = "JAPOWSERCH-livecam-discover/1.0";
const OUT = path.join(root, "data", "discovered-official-livecams.json");

const PATH_SUFFIXES = [
  "/livecamera/",
  "/live-camera/",
  "/snow/live-camera/",
  "/snow/livecamera/",
  "/winter/livecamera/",
  "/ski/livecamera/",
];

const LIVE_HINTS =
  /ライブカメラ|live\s*camera|livecamera|live-cam|ライブ映像|設置カメラ|ゲレンデカメラ|snow\s*cam|webcam/i;
const BAD_HINTS = /道路情報|ライブカメラ（道路|国道\d|交通情報|渋滞/i;

/** id → official live page（手動で追加・discover も先に試す） */
const OFFICIAL_OVERRIDES = {
  18: "https://www.niseko.ne.jp/livecamera/",
  55: "https://www.snowtomamu.co.jp/winter/livecamera/",
  306: "https://gala.co.jp/livecam/",
  55: "https://www.snowtomamu.jp/winter/livecamera/",
  307: "https://www.kandatsu.com/snow/livecamera/",
  302: "https://www.ishiuchi.com/snow/livecamera/",
  313: "https://www.joetsukokusai.com/livecamera/",
  329: "https://www.muikamuchi.jp/snow/live-camera/",
  331: "https://yuzawakogen.com/winter/livecamera/",
  333: "https://www.yuzawapark.co.jp/winter/livecamera/",
  334: "https://www.akakura.co.jp/livecamera/",
  335: "https://www.akakura.co.jp/livecamera/",
  304: "https://www.iwappara.co.jp/livecamera/",
  321: "https://www.naspa-ski.com/livecamera/",
  322: "https://www.greenpia.co.jp/tsunan/livecamera/",
  37: "https://www.kamuiski.com/livecamera/",
  114: "https://www.getokogen.com/livecamera/",
  199: "https://www.kawaba.co.jp/livecamera/",
  203: "https://www.marunuma.jp/livecamera/",
  248: "https://www.shigakogen.gr.jp/snow/livecamera-yakebitai/",
  252: "https://www.tangram.jp/snow/livecamera/",
  294: "https://www.tsugaike.gr.jp/livecamera/",
  258: "https://www.madarao.jp/snow/livecamera/",
  264: "https://www.ryuoo.com/livecamera/",
  277: "https://www.shirakaba-ski.jp/livecamera/",
  280: "https://www.tateshina1700.com/livecamera/",
  393: "https://www.gransnow.com/livecamera/",
  177: "https://www.nekoma.co.jp/livecamera/",
  182: "https://www.nekoma.co.jp/livecamera/",
  180: "https://www.grandeco.co.jp/winter/livecamera/",
  269: "https://www.kurumayama.co.jp/livecamera/",
  178: "https://www.inawashiroresort.com/livecamera/",
  298: "https://www.sanosaka.co.jp/livecamera/",
};

function registrableHost(hostname) {
  try {
    const parts = String(hostname).toLowerCase().split(".").filter(Boolean);
    if (parts.length <= 2) return parts.join(".");
    return parts.slice(-2).join(".");
  } catch {
    return "";
  }
}

function urlsFromResortUrl(resortUrl) {
  if (!resortUrl || !resortUrl.startsWith("http")) return [];
  try {
    const u = new URL(resortUrl);
    const origin = u.origin;
    const bases = new Set([origin + "/"]);
    const dir = resortUrl.replace(/\/$/, "");
    bases.add(dir + "/");
    if (!dir.endsWith(".html") && !dir.endsWith(".htm")) bases.add(dir);
    const out = [];
    for (const base of bases) {
      const b = base.endsWith("/") ? base.slice(0, -1) : base;
      for (const suf of PATH_SUFFIXES) {
        out.push(b + suf);
      }
    }
    return [...new Set(out)];
  } catch {
    return [];
  }
}

function extractLiveLinks(html, baseUrl) {
  const found = new Set();
  const re = /href\s*=\s*["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html))) {
    const raw = m[1];
    if (!/live|camera|cam|ライブ/i.test(raw)) continue;
    try {
      const abs = new URL(raw, baseUrl).href;
      if (/live|camera|cam/i.test(abs)) found.add(abs);
    } catch {
      /* skip */
    }
  }
  return [...found];
}

async function fetchHtml(url, ms = 12000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": UA, Accept: "text/html" },
      redirect: "follow",
      signal: ctrl.signal,
    });
    if (!res.ok) return null;
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html") && !ct.includes("text/plain")) return null;
    let html = await res.text();
    if (html.length > 600000) html = html.slice(0, 600000);
    return { url: res.url, html };
  } catch {
    return null;
  } finally {
    clearTimeout(t);
  }
}

const LIVE_URL_RE = /livecamera|live-camera|live_cam|livecam|\/camera\/|\/cam\d/i;

function scorePage(html, finalUrl) {
  if (BAD_HINTS.test(html)) return -1;
  const urlOk = LIVE_URL_RE.test(finalUrl || "");
  const mediaOk = /youtube\.com\/embed|\.m3u8|cloudflarestream|\/camera\/|cam\d\.jpg/i.test(html);
  if (urlOk && LIVE_HINTS.test(html)) return 2;
  if (urlOk && mediaOk) return 2;
  if (urlOk) return 1;
  return 0;
}

async function probeResort(resort, existingUrl) {
  const override = OFFICIAL_OVERRIDES[resort.id];
  if (override) {
    const hit = await fetchHtml(override);
    if (hit && scorePage(hit.html, hit.url) >= 0) {
      return { url: hit.url, source: "override" };
    }
  }
  if (existingUrl) return null;

  const candidates = [];
  if (resort.url && resort.url.startsWith("http")) {
    const home = await fetchHtml(resort.url);
    if (home && scorePage(home.html, home.url) > 0) candidates.push({ url: home.url, source: "home" });
    for (const link of extractLiveLinks(home?.html || "", home?.url || resort.url).slice(0, 8)) {
      candidates.push({ url: link, source: "home-link" });
    }
    for (const u of urlsFromResortUrl(resort.url).slice(0, 12)) {
      candidates.push({ url: u, source: "path" });
    }
  }

  const resortHost = resort.url ? registrableHost(new URL(resort.url).hostname) : "";
  for (const c of candidates) {
    try {
      const safe = ResortLivecam.safeHttpUrl(c.url);
      if (!safe) continue;
      const host = new URL(safe).hostname;
      if (ResortLivecam.hostBlocked(host)) continue;
      if (resortHost && registrableHost(host) !== resortHost && !override) {
        if (c.source === "path") continue;
      }
      const hit = await fetchHtml(safe);
      const sc = hit ? scorePage(hit.html, hit.url) : 0;
      if (!hit || sc < 1) continue;
      return { url: hit.url, source: c.source };
    } catch {
      continue;
    }
  }
  return null;
}

async function mapPool(items, fn, concurrency) {
  const out = [];
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return out;
}

async function main() {
  const write = process.argv.includes("--write");
  const limitArg = process.argv.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number(limitArg.split("=")[1]) : Infinity;

  const resorts = extractResortsFromHtml(fs.readFileSync(path.join(root, "index.html"), "utf8"));
  const liveDoc = JSON.parse(fs.readFileSync(path.join(root, "data", "resort-livecams.json"), "utf8"));
  const liveMap = ResortLivecam.mapFromDoc(liveDoc);

  const missing = resorts.filter((r) => !ResortLivecam.urlFor(r.id, liveMap));
  let targets = missing.filter((r) => r.url && r.url.startsWith("http"));
  targets = targets.slice(0, limit);

  const prior = fs.existsSync(OUT)
    ? JSON.parse(fs.readFileSync(OUT, "utf8")).resorts || {}
    : {};

  console.log(`discover-official: probing ${targets.length} resorts (${missing.length} missing total)`);

  const results = await mapPool(
    targets,
    async (r, idx) => {
      if (prior[String(r.id)]?.url) return { id: r.id, name: r.name, ...prior[String(r.id)] };
      const hit = await probeResort(r, ResortLivecam.urlFor(r.id, liveMap));
      if (idx % 25 === 24) {
        process.stdout.write(`discover-official: ${idx + 1}/${targets.length}\n`);
      }
      if (hit) return { id: r.id, name: r.name, ...hit };
      return null;
    },
    10,
  );

  const found = results.filter(Boolean);
  const resortsOut = { ...prior };
  for (const f of found) {
    if (!f.url) continue;
    resortsOut[String(f.id)] = {
      url: f.url,
      source: f.source,
      name: f.name,
      discovered_at: new Date().toISOString().slice(0, 10),
    };
  }

  console.log(`discover-official: found ${found.length} hits this run, total stored ${Object.keys(resortsOut).length}`);
  found.slice(0, 20).forEach((f) => console.log(`  ${f.id}\t${f.name}\t${f.url}`));

  const doc = {
    meta: { updated_at: new Date().toISOString(), probed: targets.length },
    resorts: resortsOut,
  };
  if (write) fs.writeFileSync(OUT, JSON.stringify(doc, null, 2) + "\n", "utf8");
  else console.log("discover-official: dry-run (pass --write to save)");
}

main();