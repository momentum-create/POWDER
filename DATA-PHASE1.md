# データ品質フェーズ1 — エージェント・施策・実装状況

入口: [ROADMAP.md](ROADMAP.md) · 詳細ロードマップはローカル `docs/MAP-ROADMAP.md`（Y8 データ品質）

## ゴール

| ID | 施策 | 状態 |
|----|------|------|
| **A1** | 複数アメダス融合（距離・山頂標高差の加重） | ✅ コード実装済 — **links 再生成で alternates 付与** |
| **A4** | ゲレンデ公表積雪の取得パイプライン | ✅ スクリプト + workflow — **fetchers 登録が必要** |
| **A7** | ピン出典バッジ（実/予/メ/近） | ✅ マップピン |

## 最適エージェント / ツールの模索結果

| 作業 | 推奨 | 理由 |
|------|------|------|
| A1 融合ロジック・テスト | **本リポジトリ + `npm test`** | 既存 amedas スタックと一体。外部 MCP 不要 |
| links 再生成 | **`node scripts/build-amedas-links.js`** | 気象庁 amedastable.json を1回取得 |
| A4 公式 HTML 抽出 | **`fetch-resort-snow-official.js`** | 依存ゼロ。サイトごとに `pattern` を人手登録 |
| A4 複雑サイトのみ | **Playwright（既存 devDep）** | JS レンダリングが必要な公式のみ E2E 兼スクレイプ |
| JA/EN 同期 | **`node scripts/checks/check-jp-en-sync.js`** | 必須ゲート |
| コードレビュー | **typescript-reviewer / code-reviewer サブエージェント** | HTML 大ファイル変更時 |
| 気象庁法令原文 | **hourei / tax-law MCP** | 今回の降雪データには不要 |
| 数値予報 GRIB | **非推奨（フェーズ3）** | 運用コスト大。Open-Meteo 維持 |

**プラグイン追加は不要** と判断。必要になったら Playwright ベースの `scripts/fetch-resort-snow-playwright.js` をサイト別に追加。

## 運用手順（A1 を本番で効かせる）

```bash
node scripts/build-amedas-links.js
node scripts/build-amedas-hourly.js   # 必要に応じて観測点集合を更新
npm run test:amedas-snow
```

`data/amedas-snow-links.json` の各リゾートに `alternates`（最大2件）が付き、昨日降雪は自動融合されます。alternates が無い旧 JSON でも **従来どおり1点** のまま動作します。

## 運用手順（A4）

1. `data/resort-snow-fetchers.json` に ID を追加:

```json
"19": {
  "url": "https://example-resort.jp/snow",
  "pattern": "積雪[：:]*\\s*(\\d+)\\s*cm"
}
```

2. 自動探索（注目50・パターン当て）: `npm run discover-resort-snow-fetchers`
3. ローカル確認: `node scripts/fetch-resort-snow-official.js --dry-run`
4. 反映: `npm run fetch-resort-snow-official`
5. GitHub Actions **Update resort snow (official pages)** または main へマージ後の cron（JST 8:45 想定）

**現状:** 蔵王系（151/160/172）など HTML 直読み可な4件を登録済み。JS 公式は Playwright 拡張待ち（フェーズ1.5）。

## 次のフェーズ2候補（未着手）

- Open-Meteo 周辺5点 max（A2）
- シーズン末バイアス校正係数 JSON（A3）
- 詳細シート常時バッジ（Y6）