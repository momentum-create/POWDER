import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  parseJapowPrefectureLivecamHtml,
  japowSlugToResortId,
} from "../scripts/lib/japow-now-livecam.js";

describe("japow-now-livecam", () => {
  const sample = `<a href="/ja/resort/shizukuishi">雫石</a></p><a href="https://www.princehotels.co.jp/ski/shizukuishi/livecamera/" data-link-type="official">カメラを見る</a>`;

  it("parses official camera links with resort slugs", () => {
    const rows = parseJapowPrefectureLivecamHtml(sample);
    assert.equal(rows.length, 1);
    assert.match(rows[0].officialUrl, /princehotels/);
  });

  it("maps shizukuishi slug to resort 115", () => {
    assert.equal(japowSlugToResortId("shizukuishi", "雫石", [{ id: 115, name: "雫石スキー場" }]), 115);
  });

  it("maps previously missing Japow slugs without relying on label fallback", () => {
    assert.equal(japowSlugToResortId("yuzawa-kogen", "湯沢高原", []), 331);
    assert.equal(japowSlugToResortId("fujimi-panorama", "富士見パノラマ", []), 286);
    assert.equal(japowSlugToResortId("okukannabe", "奥神鍋", []), 404);
    assert.equal(japowSlugToResortId("yamagata-akakura-onsen", "赤倉温泉（山形）", []), 171);
    assert.equal(japowSlugToResortId("saku-parada", "佐久パラダ", []), 233);
    assert.equal(japowSlugToResortId("kamui", "カムイスキーリンクス", []), 37);
  });
});