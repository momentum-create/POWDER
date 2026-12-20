# AI 作業指示書（コスト最適化・評価付き）

正本フォルダ: `C:\Users\Takum\Desktop\Cloude\JAPOWSERCH` のみ。  
仕様参照: [`ym0-map-yesterday-spec.md`](ym0-map-yesterday-spec.md)、[`wind-w0-report.md`](wind-w0-report.md)。  
作業メモ: ルート `memo.txt`（3行だけ。ユーザーに読ませない）。

## 作業順（再編後）

1. **CI0** — 品質チェックを GitHub Actions へ  
2. **YM2a** — チップ `data-day-offset` 基盤  
3. **YM2b** — 昨日 Glance（偽「条件良好」防止）  
4. **YM2c** — スモーク E2E  
5. **W1** — 風の帯集計（`wind_bands`、生毎時は保存しない）∥ YM2 と並行可  
6. **W2** — 時間帯バーに風数値（YM2 の後）  
7. **W3** — スコア・E2E

**W1 決定済み:** 帯集計のみ。帯定義は一覧カードと同じ 5 本（0–5 / 6–10 / 11–15 / 16–20 / 21–24 時）。今日・明日の 2 日分。

---

## ティア0 — AI なし（必ず先に実行）

| 検査 | コマンド |
|------|----------|
| JA/EN 構造同期 | `node scripts/checks/check-jp-en-sync.js` |
| AMeDAS 単体 | `npm run test:amedas-snow` |
| 風 W0/W1 検証 | `node scripts/wind-w0-verify.mjs` |
| E2E（手元・PR） | `npx playwright test tests/e2e/mobile-map-flow.spec.ts` |

grep / 差分はエディタ検索で足りる。リポジトリ全体を AI に貼らない。

---

## ティア1 — 社内 AI（既定）

| 用途 | 推奨モデル |
|------|------------|
| 実装（定常） | `composer-2.5` |
| 探索・影響調査 | `explore` + `cursor-grok-4.6-medium` |
| 差分レビュー | `code-reviewer` + `cursor-grok-4.6-high` |

**節約ルール**

- 1 タスク = 1 チャット。前提は `memo.txt` 3 行 + 当該 `docs/*.md` のみ。  
- `index.html` / `ski-powder-hunter-en.html` は **行範囲指定**で読む（各 ~500KB）。  
- 同じ調査を複数エージェントに重ねない。実装とレビューでモデルを分ける。

---

## ティア2 — 外部 AI（条件付き）

次のいずれかのときのみ提案し、ユーザー承認後に使用。

- ティア1 が同一不具合で 2 回失敗  
- 運行注記など信頼・法務に関わる文言の確定  
- データ形式の長期トレードオフ比較（帯集計以外の案）

推奨: `claude-opus-5-5-medium` または `gpt-6.2-sol-medium`。xhigh/max は既定にしない。  
外部には **差分と要点のみ**（ファイルパス・行・完了条件）。リポ全体禁止。

---

## タスク別手順

### CI0

| 項目 | 内容 |
|------|------|
| 触るファイル | [`.github/workflows/quality-checks.yml`](../.github/workflows/quality-checks.yml)、[`scripts/checks/check-jp-en-sync.js`](../scripts/checks/check-jp-en-sync.js) |
| 手順 | workflow 追加（UTF-8 BOM なし）、`npm ci` 後に sync + `test:amedas-snow`。E2E は `workflow_dispatch` + PR の別 job |
| sync 追記 | `isYesterdayTarget`、`reopenMapDetailIfOpen`、`getDayIndex` の `-1` ガード（JA/EN 同一文字列） |
| 禁止 | `npm install` で CI を組まない |
| 完了 | push で緑、JA のみ故意破壊で赤 |
| モデル | ティア1 `composer-2.5` |
| 評価 | ティア0 のみ + `code-reviewer` 差分 |

### YM2a チップ基盤

| 項目 | 内容 |
|------|------|
| 触るファイル | [`scripts/focus-view-ranking.js`](../scripts/focus-view-ranking.js)（`initDayChipTabs`）、[`index.html`](../index.html)、[`ski-powder-hunter-en.html`](../ski-powder-hunter-en.html)（`buildFocusViewRankingBlock` チップループ、`popup-day-strip`） |
| 手順 | コールバックに `parseInt(tab.getAttribute("data-day-offset"),10)`。ランキング殻チップ **-1..4**、マップ殻 **-1..6**。ラベル「昨日 / Yesterday」 |
| 禁止 | タブ index を day offset とみなすこと |
| 完了 | 押下で `setTargetDayOffset` に正しい値。0＝今日のまま |
| a11y | チップ min-height 44px、横スクロール目視 |
| モデル | ティア1 |
| 評価 | ティア0 sync + `code-reviewer` |

### YM2b 昨日 Glance

| 項目 | 内容 |
|------|------|
| 触るファイル | [`scripts/focus-view-ranking.js`](../scripts/focus-view-ranking.js)（`computeGlanceState`）、必要なら `buildFocusViewRankingBlock` の `-1` 早期 return 整理 |
| 手順 | `dayOffset === -1` で観測専用 state（go/caution/nogo の偽スコア禁止）。`getPrevDayDisplayForResort` で detail |
| 完了 | 昨日で「条件良好（参考）」が出ない。無データは `—` |
| モデル | ティア1 |
| 評価 | ティア0 + `code-reviewer` |

### YM2c スモーク E2E

| 項目 | 内容 |
|------|------|
| 触るファイル | [`tests/e2e/mobile-map-flow.spec.ts`](../tests/e2e/mobile-map-flow.spec.ts) |
| 手順 | マップ → 昨日選択 → ピン/シート → 日付変更で再描画（JA/EN） |
| 完了 | `npx playwright test` 緑 |
| モデル | ティア1 |

### W1 帯集計

| 項目 | 内容 |
|------|------|
| 触るファイル | [`scripts/fetch-weather-hourly.js`](../scripts/fetch-weather-hourly.js)、[`scripts/wind-w0-verify.mjs`](../scripts/wind-w0-verify.mjs) |
| 手順 | `hourly=` に `wind_speed_10m,wind_gusts_10m`。2 日×5 帯で max 風・max 突風 → `wind_bands`。欠測 `null` |
| 完了 | JSON 増加 &lt;100KB、`wind-w0-verify` がフィールド検証 |
| モデル | ティア1（データのみなので explore 不要でも可） |
| 評価 | `wind-w0-verify` + 容量集計 + `code-reviewer` |

### W2 / W3

| 項目 | 内容 |
|------|------|
| 前提 | YM2 完了後 |
| W2 | 既存時間帯バーに `wind_bands` 表示。運行注記は断定禁止 |
| W3 | スコア見直し + `wind-w0-verify` 前後比較をレビュー添付 |
| 外部 AI | 運行注記文言確定時のみティア2 |

---

## 評価エージェント手順

**各タスク完了時（必須）**

1. ティア0: 上表のコマンドを実行し、出力を記録  
2. ティア1: `code-reviewer` に **git diff のみ**。観点: JA/EN、`-1` 境界、a11y  
3. 実装モデル ≠ レビューモデル（回帰の見落とし防止）

**節目（推奨）**

| タイミング | 手段 |
|------------|------|
| YM2 完了 | Bugbot 相当の総合レビュー 1 回（差分全体） |
| W1 完了 | `wind-w0-verify` + 欠測率・KB 増分 |
| W3 完了 | ランキング前後比較ログをレビューに添付 |

結果は「合格 / 要修正」をチャットまたは PR 説明に 1 行で残す。

---

## チャット開始時の定型

1. `memo.txt` を読み、3 行を冒頭で伝える（続き作業時のみ）  
2. 当該タスクの上表「完了」「禁止」を再確認  
3. 着手前にティア0 が通る状態か確認（CI0 以降）

---

## 成果物一覧（本指示書と一緒に保守）

- `.cursor/やりのこし.txt` — 優先順・直近済み  
- `memo.txt` — 今 / 決めること / 残り  
- `.github/workflows/quality-checks.yml`  
- 本ファイル `docs/ai-work-instructions.md`