const test = require("node:test");
const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const lib = require("../scripts/lib/amedas-snow");

const doc = (observed_at, over) => Object.assign({ observed_at, status: "ok", active_station_count: 300 }, over || {});

test("手動実行は常に載せる", () => {
  const d = lib.decidePublish({ event: "workflow_dispatch", prev: doc("2026-11-30T18:00:00+09:00"), next: doc("2026-11-30T18:00:00+09:00") });
  assert.equal(d.publish, true);
});

test("積雪が出ている時期は前回から3時間以上たったら載せ、それ未満は載せない", () => {
  const prev = doc("2026-11-30T09:00:00+09:00");
  assert.equal(lib.decidePublish({ event: "schedule", prev, next: doc("2026-11-30T10:00:00+09:00") }).publish, false);
  assert.equal(lib.decidePublish({ event: "schedule", prev, next: doc("2026-11-30T11:00:00+09:00") }).publish, false);
  assert.equal(lib.decidePublish({ event: "schedule", prev, next: doc("2026-11-30T12:00:00+09:00") }).publish, true);
});

test("GitHub の schedule が空いても、空いた後の最初の実行で載せる（時刻が3の倍数でなくても）", () => {
  const prev = doc("2026-11-30T03:00:00+09:00");
  const d = lib.decidePublish({ event: "schedule", prev, next: doc("2026-11-30T10:00:00+09:00") });
  assert.equal(d.publish, true);
  assert.match(d.reason, /^gap_7h$/);
});

test("観測時刻が進んでいなければ載せない", () => {
  const prev = doc("2026-11-30T09:00:00+09:00");
  assert.equal(lib.decidePublish({ event: "schedule", prev, next: doc("2026-11-30T09:00:00+09:00") }).publish, false);
  assert.equal(lib.decidePublish({ event: "schedule", prev, next: doc("2026-11-30T08:00:00+09:00") }).publish, false);
});

test("前回が無い・壊れているときは載せる。今回が壊れているときは載せない", () => {
  assert.equal(lib.decidePublish({ event: "schedule", prev: null, next: doc("2026-11-30T09:00:00+09:00") }).publish, true);
  assert.equal(lib.decidePublish({ event: "schedule", prev: {}, next: doc("2026-11-30T09:00:00+09:00") }).publish, true);
  assert.equal(lib.decidePublish({ event: "schedule", prev: doc("2026-11-30T09:00:00+09:00"), next: null }).publish, false);
  assert.equal(lib.decidePublish({ event: "schedule", prev: doc("2026-11-30T09:00:00+09:00"), next: { observed_at: "x" } }).publish, false);
});

test("全点休止の時期は20時間以上たったときだけ。休止の有無が変わったら必ず載せる", () => {
  const off = (t) => doc(t, { active_station_count: 0 });
  assert.equal(lib.decidePublish({ event: "schedule", prev: off("2026-07-01T06:00:00+09:00"), next: off("2026-07-01T15:00:00+09:00") }).publish, false);
  assert.equal(lib.decidePublish({ event: "schedule", prev: off("2026-07-01T06:00:00+09:00"), next: off("2026-07-02T06:00:00+09:00") }).publish, true);
  const change = lib.decidePublish({ event: "schedule", prev: off("2026-10-20T06:00:00+09:00"), next: doc("2026-10-20T07:00:00+09:00") });
  assert.equal(change.publish, true);
  assert.equal(change.reason, "season_change");
  assert.equal(lib.decidePublish({ event: "schedule", prev: doc("2026-11-30T09:00:00+09:00"), next: doc("2026-11-30T10:00:00+09:00", { status: "offseason" }) }).reason, "season_change");
});

test("スクリプトは PUBLISH と REASON を出す", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "amedas-pub-"));
  const prev = path.join(dir, "prev.json");
  const next = path.join(dir, "next.json");
  fs.writeFileSync(prev, JSON.stringify(doc("2026-11-30T03:00:00+09:00")));
  fs.writeFileSync(next, JSON.stringify(doc("2026-11-30T10:00:00+09:00")));
  const out = execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "amedas-publish-due.js"), prev, next, "schedule"], { encoding: "utf8" });
  assert.match(out, /^PUBLISH=1$/m);
  assert.match(out, /^REASON=gap_7h$/m);
  const none = execFileSync(process.execPath, [path.join(__dirname, "..", "scripts", "amedas-publish-due.js"), path.join(dir, "missing.json"), next, "schedule"], { encoding: "utf8" });
  assert.match(none, /^PUBLISH=1$/m);
  assert.match(none, /^REASON=first_publish$/m);
});
