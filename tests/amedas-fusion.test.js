const test = require("node:test");
const assert = require("node:assert/strict");
const F = require("../scripts/lib/amedas-fusion");

test("stationCandidates は primary + alternates", () => {
  const links = {
    "10": {
      usable: true,
      station_id: "1",
      dist_km: 5,
      alternates: [{ usable: true, station_id: "2", dist_km: 12 }],
    },
  };
  const c = F.stationCandidates("10", links);
  assert.equal(c.length, 2);
  assert.equal(c[0].station_id, "1");
  assert.equal(c[1].station_id, "2");
});

test("fusePrevDay は2点の加重平均", () => {
  const prevDayFn = function () {
    return {
      jst: "2026-03-01",
      total: arguments[2] === "1" ? 10 : 20,
      h15_24: arguments[2] === "1" ? 4 : 8,
    };
  };
  const cands = [
    { station_id: "1", dist_km: 5, elev_diff_top_m: -200 },
    { station_id: "2", dist_km: 15, elev_diff_top_m: -100 },
  ];
  const out = F.fusePrevDay({}, null, cands, Date.now(), { prevDayFn });
  assert.ok(out);
  assert.equal(out.fusion_n, 2);
  assert.ok(out.h15_24 > 4 && out.h15_24 < 8);
});