/**
 * Phase 4.3: Resort search — substring, hiragana/katakana, romaji / English labels.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.ResortSearchMatch = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var PREF_EN = {
    北海道: "Hokkaido",
    青森県: "Aomori",
    岩手県: "Iwate",
    宮城県: "Miyagi",
    秋田県: "Akita",
    山形県: "Yamagata",
    福島県: "Fukushima",
    茨城県: "Ibaraki",
    栃木県: "Tochigi",
    群馬県: "Gunma",
    埼玉県: "Saitama",
    千葉県: "Chiba",
    東京都: "Tokyo",
    神奈川県: "Kanagawa",
    新潟県: "Niigata",
    富山県: "Toyama",
    石川県: "Ishikawa",
    福井県: "Fukui",
    山梨県: "Yamanashi",
    長野県: "Nagano",
    岐阜県: "Gifu",
    静岡県: "Shizuoka",
    愛知県: "Aichi",
    三重県: "Mie",
    滋賀県: "Shiga",
    京都府: "Kyoto",
    大阪府: "Osaka",
    兵庫県: "Hyogo",
    奈良県: "Nara",
    和歌山県: "Wakayama",
    鳥取県: "Tottori",
    島根県: "Shimane",
    岡山県: "Okayama",
    広島県: "Hiroshima",
    山口県: "Yamaguchi",
    徳島県: "Tokushima",
    香川県: "Kagawa",
    愛媛県: "Ehime",
    高知県: "Kochi",
    福岡県: "Fukuoka",
    佐賀県: "Saga",
    長崎県: "Nagasaki",
    熊本県: "Kumamoto",
    大分県: "Oita",
    宮崎県: "Miyazaki",
    鹿児島県: "Kagoshima",
    沖縄県: "Okinawa",
  };

  var NAME_ROMAJI = [
    ["スノーウェーブパーク", "Snow Wave Park"],
    ["ウイングヒルズ白鳥リゾート", "Wing Hills Shiratori Resort"],
    ["ホワイトピアたかす", "Whitepia Takasu"],
    ["高鷲スノーパーク", "Takasu Snow Park"],
    ["白鳥高原", "Shiratori Kogen"],
    ["白鳥リゾート", "Shiratori Resort"],
    ["スノーパーク", "Snow Park"],
    ["スキー場", "Ski Resort"],
    ["スキー", "Ski"],
    ["リゾート", "Resort"],
    ["高原", "Kogen"],
    ["パーク", "Park"],
    ["スノー", "Snow"],
    ["白鳥", "Shiratori"],
    ["高鷲", "Takasu"],
    ["町民", "Municipal"],
    ["市", "City"],
    ["国際", "International"],
    ["国定", "Quasi-National"],
    ["県営", "Prefectural"],
    ["町営", "Town"],
    ["村営", "Village"],
    ["公営", "Public"],
    ["民営", "Private"],
  ];

  function katakanaToHiragana(s) {
    return String(s).replace(/[\u30a1-\u30f6]/g, function (ch) {
      return String.fromCharCode(ch.charCodeAt(0) - 0x60);
    });
  }

  function applyNameRomaji(name) {
    var s = String(name || "");
    for (var i = 0; i < NAME_ROMAJI.length; i++) {
      s = s.split(NAME_ROMAJI[i][0]).join(NAME_ROMAJI[i][1]);
    }
    return s;
  }

  function romajiCompact(str, wanakana) {
    var s = applyNameRomaji(str);
    try {
      if (wanakana && wanakana.toRomaji) s = wanakana.toRomaji(s);
    } catch (_) {}
    return s.toLowerCase().replace(/[^a-z0-9]+/g, "");
  }

  function toHiragana(str, wanakana) {
    try {
      if (wanakana && wanakana.toHiragana) {
        return wanakana.toHiragana(str, { passRomaji: true });
      }
    } catch (_) {}
    return katakanaToHiragana(str);
  }

  function searchFields(resort, opts) {
    opts = opts || {};
    var fields = [];
    if (resort.name) fields.push(resort.name);
    if (resort.pref) fields.push(resort.pref);
    if (resort.nameEn) fields.push(String(resort.nameEn));
    var map = opts.resortNamesEn;
    if (map && (map[resort.id] != null || map[String(resort.id)] != null)) {
      fields.push(String(map[resort.id] != null ? map[resort.id] : map[String(resort.id)]));
    }
    if (resort.pref && PREF_EN[resort.pref]) fields.push(PREF_EN[resort.pref]);
    if (typeof opts.getPrefEn === "function" && resort.pref) {
      fields.push(opts.getPrefEn(resort.pref));
    }
    if (typeof opts.displayNameEn === "function") {
      var dn = opts.displayNameEn(resort);
      if (dn) fields.push(dn);
    }
    return fields;
  }

  function matches(resort, query, opts) {
    if (!resort) return false;
    var q = (query || "").trim();
    if (!q) return true;
    opts = opts || {};
    var wanakana = opts.wanakana;
    if (!wanakana && typeof globalThis !== "undefined" && globalThis.wanakana) {
      wanakana = globalThis.wanakana;
    }

    var fields = searchFields(resort, opts);
    var ql = q.toLowerCase();

    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      if (!f) continue;
      if (f.includes(q)) return true;
      if (f.toLowerCase().includes(ql)) return true;
    }

    var qHira = toHiragana(q, wanakana);
    for (var j = 0; j < fields.length; j++) {
      var fj = fields[j];
      if (!fj) continue;
      if (toHiragana(fj, wanakana).includes(qHira)) return true;
    }

    var qRomaji = romajiCompact(qHira, wanakana);
    if (qRomaji.length < 2) qRomaji = romajiCompact(q, wanakana);
    if (qRomaji.length >= 2) {
      for (var k = 0; k < fields.length; k++) {
        var fk = fields[k];
        if (!fk) continue;
        if (romajiCompact(fk, wanakana).includes(qRomaji)) return true;
      }
    }

    return false;
  }

  function prefEn(jaPref) {
    return jaPref ? PREF_EN[jaPref] || "" : "";
  }

  return {
    PREF_EN: PREF_EN,
    NAME_ROMAJI: NAME_ROMAJI,
    applyNameRomaji: applyNameRomaji,
    katakanaToHiragana: katakanaToHiragana,
    prefEn: prefEn,
    searchFields: searchFields,
    matches: matches,
  };
});