import { test } from "node:test";
import assert from "node:assert/strict";
import { tally, week, refund } from "./engine.ts";
const p = {
  ban: "A",
  kill: "B",
  original: ["A", "B", "C"],
  count: 3,
  removed: 4,
  last: [],
  stake: 0,
  target: "ban",
  offer: "D",
};
const r = {
  ban: ["A", "Z"],
  kill: ["B"],
  original: ["A", "B", "C"],
  offer: ["D"],
  last: [],
  removed: 5,
};
const miss = { ...p, ban: "X", kill: "Y", offer: "" };
function score(ps, result = r) {
  return tally(
    Object.keys(ps),
    [{ id: "2" }],
    { 2: ps },
    { 2: result },
    [],
    "2027-01-09",
  );
}
test("series bonus, total removed, final wagers and averages", () => {
  let a = tally(
    ["a"],
    [{ id: "1" }, { id: "8", final: true }],
    {
      1: { a: p },
      8: { a: { ...miss, side: "Faithful", last: ["Z", "Y"], stake: 30 } },
    },
    { 1: r, 8: { ...r, side: "Faithful", last: ["Y"] } },
    [],
    "2027-01-03",
  ).a;
  assert.equal(a.pre, 155);
  assert.equal(a.total, 240);
  assert.equal(a.avg, 120);
});
test("lone wolf threshold is strict and recruitment is independent", () => {
  assert.equal(score({ a: p, b: miss, c: miss, d: miss }).a.total, 40);
  assert.equal(score({ a: p, b: miss, c: miss, d: miss, e: miss }).a.total, 50);
});
test("standard chips and corrections", () => {
  const val = (chip, q = {}) => score({ a: { ...p, chip, ...q } }).a.total;
  assert.equal(val("Dagger"), 50);
  assert.equal(val("Dagger", { ban: "X" }), 20);
  assert.equal(val("Split Vote", { ban: "X", extra: "Z" }), 35);
  assert.equal(val("Clean Sweep"), 80);
  let a = score({ a: { ...p, chip: "Betrayal", rival: "b" }, b: miss });
  assert.equal(a.a.total, 45);
  assert.equal(a.b.total, -5);
  assert.equal(refund({ ...p, chip: "Dagger" }, { ...r, ban: [] }), true);
  assert.equal(
    score({ a: { ...p, chip: "Dagger" } }, { ...r, ban: [] }).a.total,
    30,
  );
});
test("two successful chalices cancel betrayal and other episode scores", () => {
  let q = { ...p, chip: "Poisoned Chalice" },
    a = score({
      a: q,
      b: q,
      c: { ...p, chip: "Betrayal", rival: "d" },
      d: miss,
    });
  assert.deepEqual(
    Object.values(a).map((x) => x.total),
    [40, 40, 0, 0],
  );
});
test("weekly ties count once on Monday", () => {
  assert.equal(week("2027-01-03"), "2026-12-28");
  let a = tally(
    ["a", "b"],
    [],
    {},
    {},
    ["a", "b"].map((id) => ({ id, date: "2027-01-03", points: 8 })),
    "2027-01-04",
  );
  assert.equal(a.a.total, 10);
  assert.equal(a.b.total, 10);
});
import { mystery } from "./games.ts";
import data from "./puzzles.json" with { type: "json" };
test("thirty valid puzzle sets with unique logic solutions", () => {
  const [words, tables, pots] = JSON.parse(atob(data));
  assert.equal(new Set(words).size, 30);
  for (let i = 0; i < 30; i++) {
    assert.equal(words[i].length, 5);
    assert.equal(new Set(tables[i].flatMap((g) => g[1])).size, 16);
    assert.ok(pots[i][1].length >= 10);
    const { clues, liar } = mystery(i);
    assert.deepEqual(
      [0, 1, 2, 3, 4].filter((k) =>
        clues.every((c, j) => ((c.other === k) === c.accuse) === (j !== k)),
      ),
      [liar],
    );
  }
});
test("every point reconciles including the player losing a transfer", () => {
  for (const chip of [
    "Dagger",
    "Clean Sweep",
    "Betrayal",
    "Poisoned Chalice",
    "Split Vote",
  ]) {
    const totals = score({ a: { ...p, chip, rival: "b" }, b: miss, c: p });
    for (const s of Object.values(totals))
      assert.equal(
        s.lines.reduce((n, x) => n + x.value, 0),
        s.total,
      );
  }
});
