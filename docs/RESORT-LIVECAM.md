# ゲレンデライブカメラ — 設計・運用

運用文書。公開サイト・[`docs/README.md`](README.md) には載せない。

数値は 2026-12-26 時点のリポジトリ実測。掲載 **119 / 460**、未掲載 **341**。

## 元プラン要約

実装済み:

- UI（JA/EN の TOP・マップ・ランキング詳細）が [`data/resort-livecams.json`](../data/resort-livecams.json) を読む
- ビルド [`scripts/build-resort-livecams.mjs`](../scripts/build-resort-livecams.mjs) が公式 → SKIDAY → Weathernews の順で JSON を書く
- 掲載 **119 / 460**（`official` 44、`skiday` 60、`weathernews` 15）。未掲載 **341**
- 掲載 JSON はコミットして配る。CI での毎回ネットワーク fetch ビルドはしない

未完（この文書では手順だけ固定し、件数表は持たない）:

- 掲載網羅・`discovered-official` の誤検知運用
- SKIDAY index / Japow slug の差分反映
- Weathernews 未マッチ名の手動対応
- JA/EN 画面確認
- Prince 等チェーンの未登録 id

方針として保管プランに含めないもの:

- `japow-now.com` への直リンク掲載
- CI での毎回 fetch ビルド
- 公式カメラが無い小規模場を無理に 460 件埋めること（掲載なしが正）

## 現状スナップショット

| 項目 | 値 |
|------|-----|
| RESORTS（`index.html`） | 460 |
| 掲載（`data/resort-livecams.json`） | 119 |
| 未掲載（`data/resort-livecams-missing.json`） | 341 |
| `provider: official` | 44（うち `discovered: true` が 23） |
| `provider: skiday` | 60 |
| `provider: weathernews` | 15 |
| `VERIFIED_LIVECAMS` | 21 |
| `data/discovered-official-livecams.json` | 23 |
| `data/skiday-livecam-index.json` | 82 entries / 79 resort_id |
| `JAPOW_RESORT_SLUG_TO_ID` | 16 |
| `WNI_NAME_TO_RESORT_ID` | 9 |

未掲載の全文リストの正は [`data/resort-livecams-missing.html`](../data/resort-livecams-missing.html)。この文書には件数だけ書く。

## 掲載ポリシー

- **載せるもの:** ゲレンデ（ピステ）のライブカメラ。公式ページ、SKIDAY 設置カメラ、Weathernews ソラカメ。
- **除外:** 道路カメラ、登山口のみ、交通・渋滞カメラ。discover は `道路情報` / `国道` / `交通情報` 等を落とす。Japow 発見は `driveplaza.com` / `mlit.go.jp` / NEXCO / JARTIC 等を落とす。
- **集約サイトは発見専用:** 公式 URL を探す手がかりに使う。掲載 URL にはしない。
- **掲載禁止ホスト**（[`scripts/lib/resort-livecam.js`](../scripts/lib/resort-livecam.js) の `BLOCKED_HOSTS`）: `steep.jp`、`snolio.ski`、`japansnowline.com`、`japow-now.com`、`tabide.com`、`surfsnow.jp`、`youtube.com` / `youtu.be`（`allow_youtube` が無い場合）。
- URL は `https://` のみ。未知のリゾート id はビルド・チェックで失敗する。
- 公式カメラが存在しない場はリンクなしが正しい。

## ソース優先順と `provider`

ビルドは先に入った id を上書きしない。優先順は JSON の `meta.note` と同じ。

1. **公式** — `provider: "official"`
   - [`scripts/build-resort-livecams.mjs`](../scripts/build-resort-livecams.mjs) の `VERIFIED_LIVECAMS`
   - [`data/discovered-official-livecams.json`](../data/discovered-official-livecams.json)（URL がカメラらしく、DENY に当たらないもの。`source` が `override` / `manual` なら URL パターン例外）
   - Japow Now 都道府県ページから拾った**公式**カメラ URL（`--no-fetch` のときはスキップ）。`japow-now.com` 自体は載せない
2. **SKIDAY** — `provider: "skiday"`。ホストは `skiday.app`。URL は `https://skiday.app/livecam/{slug}`
3. **Weathernews** — `provider: "weathernews"`。ホストは `weathernews.jp`。`--no-fetch` のときはスキップ

UI のリンク文言は provider で切り替わる（公式 / SKIDAY / ウェザーニュース）。

## ファイル地図

| 役割 | パス |
|------|------|
| 掲載 JSON（UI が読む） | [`data/resort-livecams.json`](../data/resort-livecams.json) |
| 未掲載 JSON / HTML / 一覧 txt | [`data/resort-livecams-missing.json`](../data/resort-livecams-missing.json)、[`data/resort-livecams-missing.html`](../data/resort-livecams-missing.html)、[`data/resort-livecams-missing.txt`](../data/resort-livecams-missing.txt) |
| 公式の手動確定 | `VERIFIED_LIVECAMS` in [`scripts/build-resort-livecams.mjs`](../scripts/build-resort-livecams.mjs) |
| 公式 discover 結果 | [`data/discovered-official-livecams.json`](../data/discovered-official-livecams.json) |
| discover 手動 override | `OFFICIAL_OVERRIDES` in [`scripts/discover-resort-livecam-official.mjs`](../scripts/discover-resort-livecam-official.mjs) |
| SKIDAY 対応表 | [`data/skiday-livecam-index.json`](../data/skiday-livecam-index.json)（出典 [skiday.app/livecam](https://skiday.app/livecam)） |
| Japow slug → id | `JAPOW_RESORT_SLUG_TO_ID` in [`scripts/lib/japow-now-livecam.js`](../scripts/lib/japow-now-livecam.js) |
| WNI 名 → id | `WNI_NAME_TO_RESORT_ID` in [`scripts/lib/weathernews-livecam.js`](../scripts/lib/weathernews-livecam.js) |
| ランタイム helper | [`scripts/lib/resort-livecam.js`](../scripts/lib/resort-livecam.js)（`urlFor` / `linkHtml` / `BLOCKED_HOSTS`） |
| JA / EN UI | [`index.html`](../index.html)、[`ski-powder-hunter-en.html`](../ski-powder-hunter-en.html) |

```mermaid
flowchart LR
  verified[VERIFIED_LIVECAMS]
  discovered[discovered-official-livecams.json]
  japow[JapowNow_pref_pages]
  skiday[skiday-livecam-index.json]
  wni[Weathernews_camera_HTML]
  build[build-resort-livecams.mjs]
  json[resort-livecams.json]
  ui[TOP_map_ranking_UI]
  verified --> build
  discovered --> build
  japow --> build
  skiday --> build
  wni --> build
  build --> json --> ui
```

## npm スクリプトと再生成

リポジトリルートで実行する。JSON はコミットする。CI は fetch ビルドしない。

| 目的 | コマンド |
|------|----------|
| 掲載 JSON を再ビルド（Japow / WNI を fetch） | `npm run build-resort-livecams` |
| 同上・ネットワークなし（公式手動 + discovered + SKIDAY index のみ） | `node scripts/build-resort-livecams.mjs --no-fetch` |
| 未掲載の公式サイトを探索して discovered を書く | `npm run discover-resort-livecams` |
| discover の dry-run | `node scripts/discover-resort-livecam-official.mjs` |
| discover を件数制限 | `node scripts/discover-resort-livecam-official.mjs --write --limit=N` |
| override を検証して discovered を種まき | `node scripts/seed-official-livecam-overrides.mjs` |
| 未掲載ビュー再生成 | `node scripts/build-resort-livecams-missing-view.mjs` |
| 品質一式 | `npm run test:quality` |

`--no-fetch` では Japow 発見と Weathernews 取得を飛ばす。既存の WNI 行を残したいときは、fetch 付きビルドの結果を正とする。

ビルド後は必ず missing ビューを再生成し、`meta.with_camera` / `meta.missing` / `meta.total` を確認する。

## 手で足す手順

優先順に合わせ、公式が取れるなら公式を先に入れる。

1. **公式 URL が分かっている**  
   `VERIFIED_LIVECAMS` に `id: "https://..."` を足す。discover 側の確定なら `OFFICIAL_OVERRIDES` か `discovered-official-livecams.json`（`source: "manual"` 可）。
2. **SKIDAY にだけある**  
   [`data/skiday-livecam-index.json`](../data/skiday-livecam-index.json) の `entries` に `{ "slug", "label", "resort_id" }` を足す。slug は `[a-zA-Z0-9_-]+`。
3. **Japow Now の slug が id に落ちない**  
   [`scripts/lib/japow-now-livecam.js`](../scripts/lib/japow-now-livecam.js) の `JAPOW_RESORT_SLUG_TO_ID` を足す。掲載 URL は公式のまま。
4. **再ビルド**  
   `npm run build-resort-livecams`  
   続けて `node scripts/build-resort-livecams-missing-view.mjs`
5. **検査**  
   `npm run test:quality`

Weathernews の表示名が自動マッチしないときは `WNI_NAME_TO_RESORT_ID` を足してから同じ 4–5 を行う。

discover の新規ヒットは `discovered-official-livecams.json` を人が見て、道路・エラーページ・無関係ホストを除いてからビルドする。

## 関連チェック

| チェック | コマンド / ファイル |
|----------|---------------------|
| 掲載 JSON（https、blocked host、provider とホストの一致、`verified_at`） | `node scripts/checks/check-resort-livecams.mjs` |
| SKIDAY index（slug、既知の `resort_id`、重複） | `node scripts/checks/check-skiday-livecam-index.mjs` |
| JA/EN が同じ JSON を fetch すること | `node scripts/checks/check-jp-en-sync.js` |
| helper の単体 | `tests/resort-livecam.test.js`（`npm run test:decision` に含む） |
| Japow パース / slug | `tests/japow-now-livecam.test.mjs`（`npm run test:decision` に含む） |
| 上記を含む手元の品質一式 | `npm run test:quality` |

GitHub Actions の [`.github/workflows/quality-checks.yml`](../.github/workflows/quality-checks.yml) は `test:decision`（helper / Japow 単体を含む）を走らせる。`check-resort-livecams` と `check-skiday-livecam-index` は手元の `npm run test:quality` で回す。

画面確認は `file://` ではなくローカル HTTP で、JA/EN の TOP 内訳・マップ・ランキング詳細のリンクを見る。
