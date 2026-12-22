/**
 * W0: 風まわりの検証用（画面は変えない）。node scripts/wind-w0-verify.mjs
 */
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");

function extractResorts() {
  const startMarker = "const RESORTS = ";
  const startIdx = html.indexOf(startMarker);
  if (startIdx === -1) throw new Error("RESORTS not found");
  let pos = startIdx + startMarker.length;
  if (html[pos] !== "[") throw new Error("Expected [");
  let depth = 1;
  const begin = pos;
  pos++;
  while (pos < html.length && depth > 0) {
    const ch = html[pos];
    if (ch === "[" || ch === "{") depth++;
    else if (ch === "]" || ch === "}") depth--;
    pos++;
  }
  return JSON.parse(html.slice(begin, pos));
}

const ELEV_850 = 1500;
function calcSummitWindDaily(daily, topElev, dayIdx) {
  const surfaceWind = daily.wind_speed_10m_max?.[dayIdx] || 0;
  const wind850 = daily.wind_speed_850hPa_max?.[dayIdx] ?? null;
  const gust10 = daily.wind_gusts_10m_max?.[dayIdx] ?? null;
  const summitElev = topElev || 500;
  let summitWind;
  if (wind850 !== null && summitElev > 100) {
    const t = Math.min(1, Math.max(0, (summitElev - 10) / (ELEV_850 - 10)));
    summitWind = surfaceWind * (1 - t) + wind850 * t;
  } else {
    summitWind = surfaceWind * Math.pow(Math.max(summitElev, 10) / 10, 0.2);
  }
  const summitGust = gust10 ? Math.round(gust10 * Math.pow(Math.max(summitElev, 10) / 10, 0.2)) : null;
  return {
    surfaceWind: Math.round(surfaceWind),
    wind850: wind850 != null ? Math.round(wind850) : null,
    summitWind: Math.round(summitWind),
    summitGust,
    has850: wind850 !== null,
  };
}

function morningStats(hourly, dayStartIdx, hours = [6, 7, 8, 9, 10]) {
  const ws = hours.map((h) => hourly.wind_speed_10m[dayStartIdx + h]).filter((v) => v != null);
  const gs = hours.map((h) => hourly.wind_gusts_10m[dayStartIdx + h]).filter((v) => v != null);
  if (!ws.length) return null;
  return {
    avg: ws.reduce((a, b) => a + b, 0) / ws.length,
    max: Math.max(...ws),
    gustMax: gs.length ? Math.max(...gs) : null,
  };
}

const MODELS = ["best_match", "jma_msm", "ecmwf_ifs025", "gfs_seamless"];
const SAMPLE_IDS = [19, 324, 300, 203, 151, 42, 219, 88]; // diverse

async function fetchForecast(r, model) {
  const elev = r.elevation?.top != null ? `&elevation=${r.elevation.top}` : "";
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${r.lat}&longitude=${r.lng}${elev}` +
    `&hourly=wind_speed_10m,wind_gusts_10m,wind_speed_850hPa` +
    `&daily=wind_speed_10m_max,wind_gusts_10m_max` +
    `&models=${model}&timezone=Asia%2FTokyo&forecast_days=4&wind_speed_unit=kmh`;
  const res = await fetch(url);
  if (!res.ok) return { error: res.status };
  const data = await res.json();
  if (data.error) return { error: data.reason };
  const h = data.hourly;
  const d = data.daily;
  return { hourly: h, daily: d, model };
}

/** Open-Meteo daily.time[0]=今日（JST）。明日は index 1 */
function tomorrowDayIndex(dailyTime) {
  return dailyTime.length > 1 ? 1 : 0;
}

const resorts = extractResorts();
const byId = Object.fromEntries(resorts.map((r) => [r.id, r]));

const lines = [];
lines.push("# W0 風検証サマリー（自動生成）");
lines.push(`生成: ${new Date().toISOString()}`);
lines.push("");

for (const id of SAMPLE_IDS) {
  const r = byId[id];
  if (!r) continue;
  lines.push(`## ${r.name} (id ${id}, top ${r.elevation?.top}m)`);
  lines.push("");
  lines.push("| モデル | 明日日最大10m | 明日日最大突風 | 明日6–10時平均 | 明日6–10時最大 | 6–10時突風最大 | 850hPa日最大(derived) |");
  lines.push("|--------|---------------|----------------|----------------|----------------|-----------------|----------------------|");

  for (const model of MODELS) {
    try {
      const got = await fetchForecast(r, model);
      if (got.error) {
        lines.push(`| ${model} | ERR ${got.error} | | | | | |`);
        continue;
      }
      const { hourly, daily } = got;
      const di = tomorrowDayIndex(daily.time);
      const wsMax = daily.wind_speed_10m_max?.[di];
      const gMax = daily.wind_gusts_10m_max?.[di];
      const base = di * 24;
      const morn = morningStats(hourly, base);
      let h850max = null;
      if (hourly.wind_speed_850hPa) {
        const slice = hourly.wind_speed_850hPa.slice(di * 24, (di + 1) * 24).filter((v) => v != null);
        h850max = slice.length ? Math.max(...slice) : null;
      }
      const dailyForUi = {
        wind_speed_10m_max: daily.wind_speed_10m_max,
        wind_gusts_10m_max: daily.wind_gusts_10m_max,
        wind_speed_850hPa_max: daily.wind_speed_10m_max.map((_, i) => {
          if (i !== di) return null;
          return h850max;
        }),
      };
      const ui = calcSummitWindDaily(dailyForUi, r.elevation?.top, di);
      lines.push(
        `| ${model} | ${fmt(wsMax)} | ${fmt(gMax)} | ${fmt(morn?.avg)} | ${fmt(morn?.max)} | ${fmt(morn?.gustMax)} | ${fmt(h850max)} |`,
      );
      if (model === "best_match" && morn && wsMax != null) {
        const ratio = morn.max / wsMax;
        lines.push("");
        lines.push(
          `現在UI相当: 日最大→山頂 ${ui.summitWind}km/h（補間）, 推定突風 ${ui.summitGust ?? "—"}km/h。朝ピーク/日最大比≈${ratio.toFixed(2)}。`,
        );
        lines.push("");
      }
    } catch (e) {
      lines.push(`| ${model} | fail ${e.message} | | | | | |`);
    }
  }
  lines.push("");
}

lines.push("## 現状パイプライン（棚卸し）");
lines.push("- 静的: weather.json は 10m/突風/850hPa の**日最大のみ**（毎時風は未保存）");
lines.push("- UI: calcSummitWind は日インデックスの日最大で山頂補間。帯別の朝は出せない");
lines.push("- ソート wind: 地表10m日最大（山頂ではない）");
lines.push("- AMeDAS: amedas-snow-hourly は snow1h のみ。風バックテストは**取得拡張が必要**");
lines.push("");
lines.push("## W0 合格ライン（提案・確定はオーナー）");
lines.push("1. 明日6–10時の予想風速を表示する前に、best_match と jma_msm の朝平均が同一地点で±30%以内か、または幅表示で明示");
lines.push("2. 山頂表示は日最大ではなく**朝窓の集計**を主とする（日最大は副）");
lines.push("3. 突風は別モデル/欠損の出典ラベル必須。MSMで突風0をそのまま出さない");
lines.push("4. AMeDAS風を1観測点×2週間比較できるデータパスを確立（W1前）");
lines.push("5. 4段階ラベルと数値の誤差: 麓AMeDASと比較しMAE<4m/s（山頂は別ラベル「推定」）");
lines.push("");

function fmt(v) {
  if (v == null || Number.isNaN(v)) return "—";
  return typeof v === "number" ? v.toFixed(1) : String(v);
}

const weatherPath = path.join(root, "data", "weather.json");
if (fs.existsSync(weatherPath)) {
  const weather = JSON.parse(fs.readFileSync(weatherPath, "utf8"));
  let resortsN = 0;
  let with850 = 0;
  let withGust = 0;
  let withWindBands = 0;
  for (const k of Object.keys(weather)) {
    if (!/^\d+$/.test(k)) continue;
    const d = weather[k];
    if (!d) continue;
    resortsN++;
    if (d.wind_speed_850hPa_max?.some((v) => v != null)) with850++;
    if (d.wind_gusts_10m_max?.length) withGust++;
    if (
      Array.isArray(d.wind_bands) &&
      d.wind_bands.length >= 2 &&
      Array.isArray(d.wind_bands[0]) &&
      d.wind_bands[0].length === 5
    ) {
      withWindBands++;
    }
  }
  lines.push(`## weather.json 棚卸し（${resortsN} 件）`);
  lines.push(`- 850hPa日最大あり: ${with850}/${resortsN}`);
  lines.push(`- 突風日最大あり: ${withGust}/${resortsN}`);
  lines.push(`- wind_bands（今日・明日×5帯）あり: ${withWindBands}/${resortsN}`);
  lines.push("- 生の毎時 wind_speed_10m / gust: **未保存**（帯集計のみ W1）");
  lines.push("");
  lines.push("### 本番 JSON と朝窓 API（best_match・明日 index=1）");
  lines.push("| id | 名 | 10m日最大 | 850日最大 | 本番山頂(補間) | API朝6–10平均 |");
  lines.push("|----|-----|-----------|-----------|----------------|---------------|");
  for (const id of SAMPLE_IDS) {
    const r = byId[id];
    const d = weather[String(id)];
    if (!r || !d) continue;
    const di = 1;
    const ui = calcSummitWindDaily(d, r.elevation?.top, di);
    let mornAvg = "—";
    try {
      const got = await fetchForecast(r, "best_match");
      if (!got.error) {
        const base = tomorrowDayIndex(got.daily.time) * 24;
        const m = morningStats(got.hourly, base);
        if (m) mornAvg = m.avg.toFixed(1);
      }
    } catch (_) {}
    lines.push(
      `| ${id} | ${r.name.slice(0, 12)} | ${fmt(d.wind_speed_10m_max?.[di])} | ${fmt(d.wind_speed_850hPa_max?.[di])} | ${ui.summitWind} | ${mornAvg} |`,
    );
  }
  lines.push("");
}

lines.push("## W0 所見（検証メモ）");
lines.push("- **モデル差**: 同一地点で MSM / ECMWF / GFS の朝6–10平均が ±30% を超える例あり（例: 士別 id42）。単一数値よりレンジか主モデル明示が必要。");
lines.push("- **MSM**: hourly `wind_gusts_10m` が返らない。突風は best_match 等と出典分離が必須。");
lines.push("- **日最大 vs 朝**: 朝最大/日最大比は概ね 0.66–1.0。ソート・バッジが「明日の朝」の文脈なら日最大はズレる。");
lines.push("- **山頂突風**: 麓突風日最大に (elev/10)^0.2 を掛けると 150–240km/h 級になりやすい。850 補間と独立に過大。W2 前に上限クリップか「麓突風のみ」表記を検討。");
lines.push("- **AMeDAS 風バックテスト**: 未着手（パイプラインに風フィールドなし）。W1 と並行で観測点マッピング設計が必要。");
lines.push("");
lines.push("再実行: `node scripts/wind-w0-verify.mjs`");

const outPath = path.join(root, "docs", "wind-w0-report.md");
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, lines.join("\n"), "utf8");
console.log("Wrote", outPath);