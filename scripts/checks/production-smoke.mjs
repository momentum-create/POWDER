#!/usr/bin/env node
/**
 * フェーズ 0.1: 本番（GitHub Pages）の軽量スモーク。ネットワーク必須。
 * node scripts/checks/production-smoke.mjs
 */
const ORIGIN = process.env.SMOKE_ORIGIN || "https://japowsearch.com";

const checks = [];

async function get(path) {
  const url = path.startsWith("http") ? path : `${ORIGIN}${path}`;
  const res = await fetch(url, { redirect: "follow" });
  const text = await res.text();
  return { url, ok: res.ok, status: res.status, text };
}

function pass(name, detail) {
  checks.push({ name, ok: true, detail });
}

function fail(name, detail) {
  checks.push({ name, ok: false, detail });
}

async function main() {
  const ja = await get("/");
  if (!ja.ok) fail("JA index", `HTTP ${ja.status}`);
  else {
    pass("JA index", `HTTP ${ja.status}`);
    if (ja.text.includes("renderTop10")) pass("JA renderTop10", "present");
    else fail("JA renderTop10", "missing");
    if (ja.text.includes("formatTopElevLabel")) pass("JA metadata UI", "formatTopElevLabel");
    else fail("JA metadata UI", "formatTopElevLabel missing (deploy lag?)");
    if (ja.text.includes("embedded powderScore fallback")) fail("JA fake TOP10", "fallback guard missing");
    else pass("JA fake TOP10", "no embedded fallback string");
    if (/昨日の観測降雪|対象日（左端が昨日）/.test(ja.text)) pass("JA yesterday copy", "ok");
    else fail("JA yesterday copy", "expected yesterday strings");
    if (ja.text.includes("top-official-note-toggle")) pass("JA official note toggle", "ok");
    else fail("JA official note toggle", "missing compact official note");
  }

  const en = await get("/ski-powder-hunter-en.html");
  if (!en.ok) fail("EN index", `HTTP ${en.status}`);
  else {
    pass("EN index", `HTTP ${en.status}`);
    if (en.text.includes("formatTopElevLabel")) pass("EN metadata UI", "formatTopElevLabel");
    else fail("EN metadata UI", "formatTopElevLabel missing");
    if (/Yesterday observed snow|left.*Yesterday/i.test(en.text)) pass("EN yesterday copy", "ok");
    else fail("EN yesterday copy", "expected yesterday strings");
    if (en.text.includes("top-official-note-toggle")) pass("EN official note toggle", "ok");
    else fail("EN official note toggle", "missing compact official note");
  }

  const meta = await get("/data/resort-snow-metadata.json");
  if (!meta.ok) fail("metadata JSON", `HTTP ${meta.status}`);
  else {
    try {
      const doc = JSON.parse(meta.text);
      const n = doc.resorts ? Object.keys(doc.resorts).length : 0;
      if (n >= 450) pass("metadata JSON", `${n} resorts`);
      else fail("metadata JSON", `only ${n} resorts`);
    } catch (e) {
      fail("metadata JSON", String(e.message || e));
    }
  }

  const bad = checks.filter((c) => !c.ok);
  for (const c of checks) {
    console.log(c.ok ? "OK" : "FAIL", c.name, "-", c.detail);
  }
  if (bad.length) {
    process.exitCode = 1;
    console.error(`production-smoke: ${bad.length} failure(s)`);
  } else {
    console.error("production-smoke: all passed");
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});