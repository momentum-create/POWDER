/**
 * 気象庁ホームページのアメダス最新時刻を取り、積雪の正時スナップショットを作る。
 * 公式 API ではない。失敗したら既存の data/amedas-snow-*.json は書き換えない。
 *
 * 積雪・降雪は毎正時だけ配信される。latest_time.txt が 10 分値でも、
 * その時刻の時を切り捨てた map/{YYYYMMDDHH0000}.json を取る。
 */
const fs = require("fs");
const path = require("path");
const lib = require("./lib/amedas-snow");

const ROOT = path.join(__dirname, "..");
const LATEST_PATH = path.join(ROOT, "data", "amedas-snow-latest.json");
const DAILY_DIR = path.join(ROOT, "data", "amedas-snow-daily");
const RECENT_PATH = path.join(ROOT, "data", "amedas-snow-recent.json");

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchText(url, { attempts = 3 } = {}) {
  let lastErr;
  for (let i = 1; i <= attempts; i += 1) {
    try {
      const res = await fetch(url, {
        cache: "no-store",
        redirect: "follow",
        headers: {
          "User-Agent": lib.USER_AGENT,
          Accept: "application/json, text/plain, */*",
          "Cache-Control": "no-cache",
          Pragma: "no-cache",
        },
      });
      if (res.status === 404) {
        const err = new Error(`HTTP 404 ${url}`);
        err.status = 404;
        throw err;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (err && err.status === 404) throw err;
      if (i < attempts) await sleep(400 * 2 ** (i - 1));
    }
  }
  throw lastErr;
}

async function fetchJson(url, opts) {
  const text = await fetchText(url, opts);
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`JSON ではありません: ${url} (${err.message})`);
  }
}

function parseArgs(argv) {
  const out = {
    hourlyDir: null,
    archiveRoot: null,
    backfillHours: 0,
    updateDaily: true,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--help" || a === "-h") out.help = true;
    else if (a === "--no-daily") out.updateDaily = false;
    else if (a === "--hourly-dir") out.hourlyDir = argv[++i];
    else if (a === "--archive-root") out.archiveRoot = argv[++i];
    else if (a === "--backfill-hours") out.backfillHours = Number(argv[++i]);
    else throw new Error(`不明な引数です: ${a}`);
  }
  if (!Number.isInteger(out.backfillHours) || out.backfillHours < 0 || out.backfillHours > 72) {
    throw new Error("--backfill-hours は 0 から 72 の整数にしてください");
  }
  return out;
}

function archiveHas(archiveRoot, observedAt) {
  if (!archiveRoot) return false;
  return fs.existsSync(path.join(archiveRoot, lib.snapshotRelPath(observedAt)));
}

function writeSnapshotFile(hourlyDir, doc) {
  if (!hourlyDir) return null;
  const rel = lib.snapshotRelPath(doc.observed_at);
  const dest = path.join(hourlyDir, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  const tmp = dest + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(doc) + "\n", "utf8");
  if (fs.existsSync(dest)) fs.rmSync(dest);
  fs.renameSync(tmp, dest);
  return dest;
}

async function fetchMapHour(observedAt) {
  const stamp = lib.stampOf(observedAt);
  const url = lib.URLS.map.replace("{stamp}", stamp);
  const map = await fetchJson(url, { attempts: 2 });
  return { map, url, observedAt };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) {
    console.log(
      [
        "usage: node scripts/fetch-amedas-snow.js [--no-daily]",
        "       [--hourly-dir DIR] [--archive-root DIR] [--backfill-hours N]",
      ].join("\n")
    );
    return;
  }

  const generatedAt = lib.formatJst(new Date());
  const latestRaw = await fetchText(lib.URLS.latestTime);
  const latest = lib.parseLatestTime(latestRaw);
  const table = await fetchJson(lib.URLS.table);

  let current = null;
  let lag = 0;
  for (; lag <= 2; lag += 1) {
    const observedAt = lib.shiftHour(latest.observedAt, -lag);
    try {
      current = await fetchMapHour(observedAt);
      break;
    } catch (err) {
      if (!err || err.status !== 404 || lag === 2) throw err;
      console.error(`map が 404 のため1時間戻します: ${observedAt}`);
      await sleep(300);
    }
  }

  const snapshots = [];
  const latestDoc = lib.buildSnapshot({
    table,
    map: current.map,
    observedAt: current.observedAt,
    latestTime: latest.latestTime,
    generatedAt,
    mapUrl: current.url,
  });
  snapshots.push(latestDoc);
  if (latestDoc.snow_station_count < 200) {
    throw new Error(`積雪観測所が少なすぎます (${latestDoc.snow_station_count})。表の解釈を確認してください`);
  }
  if (!current.map || typeof current.map !== "object" || Object.keys(current.map).length < 500) {
    throw new Error("全国スナップショットの地点数が少なすぎます。既存ファイルは変更しません");
  }

  const backfill = [];
  for (let step = 1; step <= args.backfillHours; step += 1) {
    const observedAt = lib.shiftHour(current.observedAt, -step);
    if (archiveHas(args.archiveRoot, observedAt)) continue;
    await sleep(400);
    try {
      const got = await fetchMapHour(observedAt);
      if (!got.map || typeof got.map !== "object" || Object.keys(got.map).length < 500) {
        throw new Error(`map の地点数が少なすぎます: ${got.observedAt}`);
      }
      backfill.push(
        lib.buildSnapshot({
          table,
          map: got.map,
          observedAt: got.observedAt,
          latestTime: latest.latestTime,
          generatedAt,
          mapUrl: got.url,
        })
      );
    } catch (err) {
      if (err && err.status === 404) {
        console.error(`これより前の map は無いため打ち切ります: ${observedAt}`);
        break;
      }
      throw err;
    }
  }

  const all = [...backfill.reverse(), ...snapshots];
  if (args.updateDaily) {
    lib.mergeSnapshotsIntoDaily(DAILY_DIR, all, generatedAt);
    lib.writeJsonAtomic(
      RECENT_PATH,
      lib.buildRecentDoc({ dailyDir: DAILY_DIR, observedAt: latestDoc.observed_at, generatedAt })
    );
  }
  lib.writeJsonAtomic(LATEST_PATH, latestDoc);
  for (const doc of all) writeSnapshotFile(args.hourlyDir, doc);

  console.log(
    [
      `observed_at=${latestDoc.observed_at}`,
      `latest_time=${latestDoc.latest_time}`,
      `status=${latestDoc.status}`,
      `active=${latestDoc.active_station_count}`,
      `suspended=${latestDoc.suspended_station_count}`,
      `missing=${latestDoc.missing_station_count}`,
      `stations=${latestDoc.snow_station_count}`,
      `lag_hours=${lag}`,
      `backfill=${backfill.length}`,
    ].join(" ")
  );
}

main().catch((err) => {
  console.error("アメダス積雪の取得に失敗しました。既存ファイルは変更しません。");
  console.error(err && err.stack ? err.stack : err);
  process.exit(1);
});
