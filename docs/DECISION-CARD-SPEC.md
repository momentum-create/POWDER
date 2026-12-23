# 判断カード仕様（フェーズ 3.0）

`629528ac` を丸ごと戻さず、監査 P0 を満たす形で **今日・明日（offset 0–1）** の TOP 判断行を再投入するための正本です。  
**HTML には `DECISION_CARD_TOP_ENABLED` で配線済み（現状は `false`）**。モデルは `scripts/lib/decision-card-display.js`、TOP 組み立ては `scripts/lib/top-decision-card.js`。

## 表示対象

| offset | カード | 備考 |
|--------|--------|------|
| -1 昨日 | **出さない** | 観測ペアのみ（現行 `buildTopCardSortDisplay`） |
| 0 今日 | 判断カード | 夜の実測 + 日中予報 |
| 1 明日 | 判断カード | **実測夜雪を混ぜない**（3.4） |
| 2+ | **出さない** | 傾向・レンジは現行 meta のまま |

## 行構成（監査モック）

1. **夜の新雪** — 実測 cm または `—`（欠測は 0 と書かない）
2. **日中・予報** — `SnowForecastDisplay.formatSnowByLead`
3. **朝の風** — `wind_bands` 6–10 時帯。欠測は `—`（0 m/s としない）
4. **雨リスク** — `MeasurementDisplay.rainRiskLabel`（系列なしは `—`、`雨なし` 禁止）
5. **判定** — パウダースコアから go / caution / nogo（文言は「参考」表現。例: 条件良好（参考）／昨日はスコア偽表示禁止）

## 共有ライブラリ（フェーズ2済み）

| 用途 | モジュール |
|------|------------|
| 欠測・雨・風ラベル | `measurement-display.js` |
| 降雪レンジ・傾向 | `snow-forecast-display.js` |
| 風注意見出し | `wind-caution-display.js` |
| 帯風 | `wind-bands-display.js` |
| カード行組み立て | `decision-card-display.js` |

## 再投入時の実装順（ロードマップ）

| ID | 内容 |
|----|------|
| 3.1 | VPFD prefetch で `renderTop10` 再入禁止 |
| 3.2 | `elevationFactor` 一貫（2.8 で API 側は済） |
| 3.3 | `targetDateIso` stale（off&lt;0） |
| 3.4 | 明日に今日観測を夜雪と出さない |
| 3.5 | フッターリンク safe DOM |
| 3.6 | 朝風 JMA 欠測 |
| 3.7 | EN パリティ |
| 3.8 | お気に入り比較 |
| 3.9 | Playwright 再描画ガード |

## 有効化条件（将来）

- `DecisionCardDisplay.isEligibleDayOffset(n)` が true
- `buildDecisionCardModel(...)` の `enabled: true`
- `index.html` / EN で **明示フラグ**（例: `DECISION_CARD_TOP_ENABLED`）を true にしたときだけ `renderTop10` に差し込む