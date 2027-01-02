# ゲレンデライブカメラ残タスク（保管）

運用文書。公開サイト・`docs/README.md` には載せない。未掲載の全文リストはここに貼らない。

最終更新: 2026-12-29  
掲載: **119 / 460**（`data/resort-livecams.json` の `resorts` 件数）  
未掲載: **341**（`data/resort-livecams-missing.json` の `meta.missing` および `missing` 配列件数）  
データ生成: livecams `2026-12-26T11:44:39.532Z` / missing `2026-12-26T11:12:59.878Z`  
内訳: official 44 / skiday 60 / weathernews 15

未掲載の正本は [`data/resort-livecams-missing.html`](../data/resort-livecams-missing.html)（JSON は [`data/resort-livecams-missing.json`](../data/resort-livecams-missing.json)）。この文書には最終更新日と件数だけ書く。

公式カメラが存在しない小規模場は「掲載なし」が正。L1 では unattainable を区別する。japow-now.com への直リンクは掲載しない（発見専用）。

## 進捗表

| ID | 内容 | 現状 | 完了条件 |
|----|------|------|----------|
| L1 | 掲載網羅 | 119 / 460、未掲載 341 | 段階目標 200 → 300 → 可能な限り。unattainable を区別 |
| L2 | discovered-official 誤検知 | 登録 23 件、probed 280。誤検知記録 0 | 誤検知ゼロ運用。DENY 見直しを記録 |
| L3 | SKIDAY index 差分 | index 82 slug / 79 id。うち skiday 掲載 60、他ソース済み 19、index 内の未掲載 0。ライブ一覧との差分は未計測 | [skiday.app/livecam](https://skiday.app/livecam) との差分 slug を index に反映 |
| L4 | Japow slug 不足 | マップ 16 slug / 14 id。マップ済み未掲載 1（id 117）。県ページとの不足 slug は未計測 | `JAPOW_RESORT_SLUG_TO_ID` の不足分を埋める |
| L5 | Weathernews 未マッチ名 | 手動マップ 9 件（すべて掲載済み）。weathernews 掲載 15。一覧の未マッチ名は未計測 | 未マッチ名を `WNI_NAME_TO_RESORT_ID` に追加 |
| L6 | 画面確認 | 未実施 | JA/EN の TOP 内訳・マップ・ランキングでリンク表示。ローカルサーバー（`file://` 不可） |
| L7 | Prince 等チェーン | Prince 公式カメラ URL 7 id。公式サイトが Prince の 10 場のうち未掲載 2 | `princehotels.co.jp/ski/*/livecamera` の未登録 id を洗い出す |

## 更新手順

ビルドまたは missing ビュー再生成のあと、数字だけ直す。341 件全文はコミットしない。

1. `data/resort-livecams.json` の件数と `data/resort-livecams-missing.json` の `meta` を照合する（合計 460、重複なし）。
2. この文書の「最終更新」「掲載」「未掲載」と L1–L7 の現状数値を更新する。
3. 未掲載一覧を見るときは `data/resort-livecams-missing.html` を開く。

missing ビュー再生成（ビルド後）:

```bash
node scripts/build-resort-livecams-missing-view.mjs
```

品質の最低ライン: `node scripts/checks/check-resort-livecams.mjs` と `npm run test:decision` の livecam 系。

---

## L1 掲載網羅

現状: **119 / 460** 掲載、未掲載 **341**。

段階目標（掲載件数）:

- [ ] 200
- [ ] 300
- [ ] 可能な限り（公式カメラがある場）

区別:

- 掲載済み: 119
- 未掲載（カメラ有無未判定を含む）: 341
- unattainable（公式・SKIDAY・WNI のいずれにもゲレンデカメラが無い）: 未集計

100% 掲載は目標にしない。道路・登山口のみのカメラは除外する。

---

## L2 discovered-official 誤検知

現状: [`data/discovered-official-livecams.json`](../data/discovered-official-livecams.json) に **23** 件。`meta.probed` は **280**。人手除去後のメモあり。この保管時点での誤検知記録は **0** 件。

運用:

1. discover 結果を人が見て、道路カメラ・エラーページ・無関係ホストを除く。
2. 誤検知が出た id / URL / 理由を下の記録に書く。
3. 再発防止は [`scripts/discover-resort-livecam-official.mjs`](../scripts/discover-resort-livecam-official.mjs) と build 側 `DISCOVERED_DENY_RE`（現状 `error.html|harumslot|nap-camp|snova\d`）を見直す。
4. 同一ドメイン以外への飛び先は採用しない。

誤検知記録:

| 日付 | id | URL | 理由 | 対応 |
|------|----|-----|------|------|
| — | — | — | なし | — |

---

## L3 SKIDAY index 差分

現状（ローカル index のみ。ライブ一覧は未取得）:

- [`data/skiday-livecam-index.json`](../data/skiday-livecam-index.json): **82** slug、**79** resort id（`captured_at` 2026-12-26）
- そのうち `provider: skiday` で掲載: **60**
- 公式など他ソースで既掲載: **19**
- index にあるが未掲載: **0**
- [skiday.app/livecam](https://skiday.app/livecam) にあって index に無い slug: **未計測**

作業: ライブ一覧との差分 slug を index に足し、`npm run build-resort-livecams` のあと missing ビューを再生成する。海外・BC・テストは含めない。

---

## L4 Japow slug 不足

現状（マップ定義のみ。Japow 県ページは未取得）:

- [`scripts/lib/japow-now-livecam.js`](../scripts/lib/japow-now-livecam.js) の `JAPOW_RESORT_SLUG_TO_ID`: **16** slug、**14** ユニーク id
- マップ済みだが未掲載: **1**（id 117 遠野市赤羽根スキー場）
- Japow 県ページにあってマップに無い slug: **未計測**

作業: 不足 slug をマップに足す。取得した公式 URL だけを使い、japow-now.com 自体は掲載しない。

---

## L5 Weathernews 未マッチ名

現状（手動マップと掲載 JSON のみ。WNI 一覧 HTML は未取得）:

- [`scripts/lib/weathernews-livecam.js`](../scripts/lib/weathernews-livecam.js) の `WNI_NAME_TO_RESORT_ID`: **9** 件。いずれも掲載済み
- `provider: weathernews` 掲載: **15**
- [weathernews.jp/ski/camera](https://weathernews.jp/ski/camera/) に載るが自動・手動とも未マッチの名前: **未計測**

作業: 未マッチ名を `WNI_NAME_TO_RESORT_ID` に足して再ビルドする。

---

## L6 画面確認チェックリスト

`file://` では確認しない。リポジトリルートでローカルサーバーを立てる。

```bash
python3 -m http.server 8000
```

JA: `http://localhost:8000/index.html`  
EN: `http://localhost:8000/ski-powder-hunter-en.html`

代表場（現状の掲載ソース）:

| 場 | id | ソース |
|----|----|--------|
| 苗場 | 325 | official（Prince） |
| 関温泉 | 341 | weathernews |
| 雫石 | 115 | official（Prince） |
| キャンモア | 38 | skiday |

確認項目:

- [ ] JA TOP 内訳で、掲載場にライブカメラリンクが出る
- [ ] EN TOP 内訳で、掲載場にライブカメラリンクが出る
- [ ] JA マップ（ピン／詳細）でリンクが出る
- [ ] EN マップでリンクが出る
- [ ] JA ランキング詳細でリンクが出る
- [ ] EN ランキング詳細でリンクが出る
- [ ] 苗場・関温泉・雫石・キャンモアで上記が通る
- [ ] 未掲載の代表場ではリンクが出ない
- [ ] リンク先が公式 / SKIDAY / Weathernews であり、japow-now.com ではない

---

## L7 Prince 等チェーン

現状（`data/resort-livecams.json` と RESORTS の公式 URL）:

Prince 公式ライブカメラ URL で掲載: **7** id

- 54 富良野、115 雫石、205 Mt.T、323 Mt.Naeba、324 かぐら、325 苗場、339 妙高杉ノ原

RESORTS の公式 URL が `princehotels.co.jp/ski/` の場: **10**

- 公式カメラ掲載: 54, 115, 323, 324, 325, 339
- 他ソースで掲載: 215 万座（skiday）、248 焼額山（skiday）
- 未掲載: **2** — 226 軽井沢プリンスホテルスキー場、328 六日町八海山スキー場

作業: `https://www.princehotels.co.jp/ski/*/livecamera/` を開き、未登録 id だけ `VERIFIED_LIVECAMS` に足す。既存 id は重複させない。他チェーンも同じ手順で未登録 id を洗う。
