import { test } from "node:test";
import { chipBeats } from "./reckoning.ts";
import assert from "node:assert/strict";
import {
  tally,
  week,
  refund,
  refundShield,
  SHIELD_KEY,
  canCatchUp,
  catchUpCutoff,
  isFinalWeek,
} from "./engine.ts";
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
test("reveal keeps both sides of a mutual Chalice and ignores other episodes", () => {
  const a = { ...p, offer:"", chip:"Poisoned Chalice", rival:"b" };
  const table = score({a, b:{...a, rival:"a"}});
  const beats = chipBeats("a","2",table,a,0);
  assert.equal(beats.find(b => b.value < 0).value,-10);
  assert.ok(beats.some(b => b.detail.includes("B lost 10 points")));
  assert.deepEqual(chipBeats("a","1",table,undefined,0),[]);
});
test("reveal names blocked attackers and shows protection once", () => {
  const victim = {...miss, kill:"B", personalShield:true};
  const picks = {victim, sam:{...p,chip:"Betrayal",rival:"victim"},
    ivy:{...p,chip:"Poisoned Chalice",rival:"victim"}};
  const table = score(picks);
  const exposed = score({...picks,victim:{...victim,personalShield:false}});
  const beats = chipBeats("victim","2",table,victim,table.victim.log[2]-exposed.victim.log[2]);
  assert.ok(beats.some(b => b.detail.includes("Sam tried")));
  assert.ok(beats.some(b => b.detail.includes("Ivy tried")));
  assert.deepEqual(beats.filter(b => b.saved).map(b => b.saved),[7]);
});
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
  assert.equal(a.pre, 32);
  // Ep 1: 40 (ban 10 + kill 10 + offer 20) + pre 30 = 70
  // Ep 8 (final): stake capped at 15 (+15), last Y (+10), last Z (-5) = +20; pre removed (+2) -> total 92
  assert.equal(a.total, 92);
  assert.equal(a.avg, 46);
  // League form excludes series, final wager, and prize winner points: (40 + 0) / 2 = 20
  assert.equal(a.formAvg, 20);
});
test("lone wolf threshold is a sole correct pick among three or more", () => {
  assert.equal(score({ a: p, b: miss, c: miss, d: miss }).a.total, 50);
  assert.equal(score({ a: p, b: miss, c: miss, d: miss, e: miss }).a.total, 50);
});
test("standard chips and corrections", () => {
  const val = (chip, q = {}) => score({ a: { ...p, chip, ...q } }).a.total;
  assert.equal(val("Dagger"), 50);
  assert.equal(val("Dagger", { ban: "X" }), 25);
  assert.equal(val("Split Vote", { ban: "X", extra: "Z" }), 37);
  assert.equal(val("Clean Sweep"), 60);
  let a = score({ a: { ...p, chip: "Betrayal", rival: "b" }, b: miss });
  assert.equal(a.a.total, 45);
  assert.equal(a.b.total, -5);
  assert.equal(refund({ ...p, chip: "Dagger" }, { ...r, ban: [] }), true);
  assert.equal(
    score({ a: { ...p, chip: "Dagger" } }, { ...r, ban: [] }).a.total,
    30,
  );
});
test("two simultaneous targeted chalices halve the victim once, capped at 15 lost, after Betrayal", () => {
  let q = { ...p, chip: "Poisoned Chalice", rival: "c" },
    a = score({
      a: q,
      b: q,
      c: { ...p, chip: "Betrayal", rival: "d" },
      d: miss,
    });
  // a and b are not targeted (40 each). c has 40 + 5 (betrayal) = 45 -> halved once, capped at 15 lost -> 30. d has -5.
  assert.deepEqual(
    Object.values(a).map((x) => x.total),
    [40, 40, 30, -5],
  );
});
test("daily games track Games Champion totals without adding league points", () => {
  assert.equal(week("2027-01-03"), "2026-12-28");
  let a = tally(
    ["a", "b"],
    [],
    {},
    {},
    ["a", "b"].map((id) => ({ id, date: "2027-01-03", points: 8 })),
    "2027-01-04",
  );
  assert.equal(a.a.total, 0);
  assert.equal(a.b.total, 0);
  assert.equal(a.a.games, 8);
  assert.equal(a.b.games, 8);
});
import {
  mystery,
  seats,
  conflict,
  candidates,
  tileScore,
  tableScore,
  chestBoard, chestScore, steps, possibleShields, cells, truth, tileRow,
} from "./trials.ts";
import data from "./puzzles.json" with { type: "json" };
test("sixty valid puzzle sets with unique logic solutions", () => {
  const [words, tables] = JSON.parse(atob(data));
  assert.equal(new Set(words).size, 60);
  const usedPairs = new Set();
  const perSeat = [0, 0, 0, 0, 0];
  for (let i = 0; i < 60; i++) {
    assert.equal(words[i].length, 5);
    assert.equal(new Set(tables[i].flatMap((g) => g[1])).size, 16);
    assert.equal(tables[i].length, 4);
    for (const [link, group] of tables[i]) {
      assert.ok(link);
      assert.equal(group.length, 4);
      for (const a of group) for (const b of group) {
        if (a >= b) continue;
        const pair = a + ":" + b;
        assert.ok(!usedPairs.has(pair), "Repeated pair on board " + (i + 1) + ": " + pair);
        usedPairs.add(pair);
      }
    }
    const { clues, answer, count } = mystery(i);
    for (const seat of seats(answer)) perSeat[seat]++;
    assert.deepEqual(
      candidates(count).filter((mask) => conflict(clues, mask) < 0),
      [answer],
    );
    assert.ok(clues.filter((c) => c.kind >= 2).length >= 3);
  }
  assert.deepEqual(perSeat, [16, 16, 16, 16, 16]);
});
test("trial scoring boundaries", () => {
  assert.deepEqual([0,1,2,3,4,5,6,7,8].map(tileScore), [0,10,10,9,8,7,6,5,4]);
  assert.equal(tableScore(3, 4), 6);
  assert.deepEqual(
    [0, 1, 2, 3].map((n) => tableScore(4, n)),
    [10, 9, 8, 8],
  );
  assert.deepEqual([1,2,3,4,5,6,7,8,9,25].map(chestScore),[10,10,9,8,7,6,5,4,3,3]);
});
test("best five daily totals decide a full week, including a shared win", () => {
  const rows = [];
  for (const id of ["a", "b"])
    for (let i = 4; i <= (id === "a" ? 10 : 8); i++)
      for (const game of ["TraitorTile", "Breakfast"])
        rows.push({
          date: "2027-01-" + String(i).padStart(2, "0"),
          game,
          id,
          points: i > 8 ? 1 : 5,
        });
  const board = (d) => tally(["a", "b"], [], {}, {}, rows, d);
  assert.equal(board("2027-01-10").a.weekly, 50);
  assert.equal(board("2027-01-10").a.games, 50);
  assert.equal(board("2027-01-10").a.gamesRaw, 54);
  assert.equal(board("2027-01-11").a.bonus, 0);
  assert.equal(board("2027-01-11").b.bonus, 0);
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
import { streak, trialStats } from "./games.ts";
import { schedule, departures, newsMatches } from "./scripts/monitor.mjs";
import { proposals, readDraft } from "./monitor.ts";
import { weeklyRows } from "./cards.ts";
test("a daily streak counts distinct days and leaves today open until midnight", () => {
  const data = ["TraitorTile", "Breakfast", "Spot", "ChestHunt", "TraitorTile"].map(
    (game) => ({ date: "2027-01-01", game }),
  );
  data.push({ date: "2027-01-02", game: "Spot" });
  assert.deepEqual(streak("2027-01-03", data), {
    current: 2,
    best: 2,
    full: 1,
  });
  assert.equal(streak("2027-01-04", data).current, 0);
});
test("monitor ignores specials, locked changes and schedule gaps", () => {
  const dates = schedule(
    [1, 2, 3, 5, null].map((n) => ({
      season: 5,
      number: n,
      airdate: "2027-01-0" + (n || 1),
      airtime: "20:00",
      type: n ? "regular" : "special",
    })),
  );
  assert.equal(Object.keys(dates).length, 4);
  let suggestions = proposals(
    { dates },
    [
      { date: "2027-01-01", id: "1" },
      { date: "2027-01-02", id: "2" },
    ],
    Date.parse("2027-01-01T22:00Z"),
  );
  assert.deepEqual(
    suggestions.map((x) => [x.id, x.available]),
    [
      ["3", true],
      ["5", false],
    ],
  );
});
test("double banishment stays private until watched, cliffhanger stays blank", () => {
  const rows = [
    ["Alice", "Banished<br>(Episode 2)"],
    ["Zoe", "Banished (Episode 2)"],
    ["Ray", "Murdered? Episode 2"],
    ["Sam", "Murdered (Episode 3)"],
  ];
  const result = departures(
    '<table class="wikitable">' +
      rows
        .map(
          ([name, event]) =>
            "<tr><th>" + name + "</th><td>25</td><td>" + event + "</td></tr>",
        )
        .join("") +
      "</table>",
  );
  assert.deepEqual(result[2], { ban: ["Alice", "Zoe"], kill: [] });
  const feed = { episodes: { 2: btoa(JSON.stringify(result[2])) } };
  assert.equal(readDraft(feed, "2", 1, ["Alice"]), null);
  assert.deepEqual(readDraft(feed, "2", 2, ["Alice"]), {
    ban: ["Alice"],
    kill: [],
    unknown: ["Zoe"],
    reports: [],
  });
});
test("weekly standings exclude other weeks and separate raw games points", () => {
  const ep = [
    { id: "1", date: "2027-01-01" },
    { id: "2", date: "2027-01-06" },
  ];
  const totals = tally(
    ["a"],
    ep,
    { 1: { a: p }, 2: { a: p } },
    { 1: r, 2: r },
    [{ date: "2027-01-01", game: "TraitorTile", points: 8, id: "a" }],
    "2027-01-08",
  );
  const first = weeklyRows(totals, ep, "2026-12-28")[0],
    second = weeklyRows(totals, ep, "2027-01-04")[0];
  assert.equal(first.weekly + second.weekly, totals.a.total);
  assert.equal(first.weekly, totals.a.pre + totals.a.log["1"]);
});
test("news corroboration requires matching date, source, name and event", () => {
  const rss =
    "<item><title>The Traitors recap</title><pubDate>Fri, 01 Jan 2027 21:00:00 GMT</pubDate><description>Alice was banished.</description><link>https://www.radiotimes.com/example</link></item>";
  const row = { ban: ["Alice"], kill: ["Beth"] };
  assert.equal(newsMatches(rss, "2027-01-01", row).length, 1);
  assert.equal(newsMatches(rss, "2027-01-02", row).length, 0);
  assert.equal(
    newsMatches(rss.replace("banished", "murdered"), "2027-01-01", row).length,
    0,
  );
});
test("four original Traitors score four hits, the full set and the count", () => {
  const original = ["A", "B", "C", "D"];
  const score = tally(
    ["a"],
    [{ id: "1" }],
    { 1: { a: { ...miss, original, count: 4 } } },
    { 1: { ...r, original } },
    [],
    "2027-01-02",
  );
  assert.equal(score.a.pre, 35);
});
test("five original Traitors score cleanly and extra guesses lose the all-correct bonus", () => {
  const five = ["A", "B", "C", "D", "E"];
  const exact = tally(
    ["a"],
    [{ id: "1" }],
    { 1: { a: { ...miss, original: five, count: 5 } } },
    { 1: { ...r, original: five } },
    [],
    "2027-01-02",
  );
  assert.equal(exact.a.pre, 40);
  const hedged = tally(
    ["a"],
    [{ id: "1" }],
    { 1: { a: { ...miss, original: ["A", "B", "C", "D"], count: 4 } } },
    { 1: { ...r, original: ["A", "B", "C"] } },
    [],
    "2027-01-02",
  );
  assert.equal(hedged.a.pre, 15);
});
test("three-way early removal twist scores +5 for the matching outcome", () => {
  const eps = [
    { id: "1", noBan: true, closed: true, final: false },
    { id: "2", noBan: false, closed: true, final: true },
  ];
  const base = { ...miss, ban: "", kill: "" };
  const empty = {
    ban: [],
    kill: [],
    offer: [],
    departed: [],
    original: [],
    removed: 0,
    side: "Faithful",
    last: [],
  };
  const ps = {
    1: {
      ret: { ...base, earlyRemoval: "Returns" },
      noRet: { ...base, earlyRemoval: "No return" },
      none: { ...base, earlyRemoval: "None" },
    },
  };
  // Case 1: removed and returns in Ep 2
  const r1 = tally(
    ["ret", "noRet", "none"],
    eps,
    ps,
    {
      1: { ...empty, twists: ["earlyExit"] },
      2: { ...empty, twists: ["earlyReturn"] },
    },
    [],
    "2027-01-03",
  );
  assert.equal(r1.ret.pre, 3);
  assert.equal(r1.noRet.pre, 0);
  assert.equal(r1.none.pre, 0);
  // Case 2: removed in Ep 1, never returns by Final
  const r2 = tally(
    ["ret", "noRet", "none"],
    eps,
    ps,
    { 1: { ...empty, twists: ["earlyExit"] }, 2: empty },
    [],
    "2027-01-03",
  );
  assert.equal(r2.ret.pre, 0);
  assert.equal(r2.noRet.pre, 3);
  assert.equal(r2.none.pre, 0);
  // Case 3: nobody removed early
  const r3 = tally(
    ["ret", "noRet", "none"],
    eps,
    ps,
    { 1: empty, 2: empty },
    [],
    "2027-01-03",
  );
  assert.equal(r3.ret.pre, 0);
  assert.equal(r3.noRet.pre, 0);
  assert.equal(r3.none.pre, 3);
});
test("per-episode twists score live, never spoil earlier views, survive Chalice, settle No at Final, and suppress closed void lines", () => {
  const eps = [
    { id: "1", noBan: true, closed: true, final: false },
    { id: "2", noBan: false, closed: false, final: false },
    { id: "3", noBan: false, closed: true, final: false },
    { id: "4", noBan: false, closed: false, final: false },
    { id: "5", noBan: false, closed: true, final: true },
  ];
  const base = { ...miss, ban: "", kill: "" };
  const picks = {
    1: {
      yesAll: {
        ...base,
        earlyRemoval: "Returns",
        secretPair: "Yes",
        plainSight: "Yes",
        anyRecruit: "Yes",
        shieldBlock: "Yes",
        secretTraitor: "Yes",
      },
      noAll: {
        ...base,
        earlyRemoval: "None",
        secretPair: "No",
        plainSight: "No",
        anyRecruit: "No",
        shieldBlock: "No",
        secretTraitor: "No",
      },
    },
    3: {
      yesAll: { ...miss, ban: "A", kill: "", chip: "Poisoned Chalice", rival: "noAll" },
      noAll: { ...miss, ban: "A", kill: "" },
    },
  };
  const emptyRes = {
    ban: [],
    kill: [],
    offer: [],
    departed: [],
    original: [],
    removed: 0,
    side: "Faithful",
    last: [],
  };
  const results = {
    1: { ...emptyRes, departed: ["Ada"], twists: ["earlyExit", "secretTraitor"] },
    2: { ...emptyRes, ban: ["Bea"], kill: [] },
    3: { ...emptyRes, ban: ["A"], twists: ["plainSight", "plainSight"] },
    4: {
      ...emptyRes,
      returned: ["Ada"],
      ban: ["Finn"],
      twists: ["earlyReturn", "plainSight", "shieldBlock"],
    },
    5: { ...emptyRes, ban: ["Esme"], removed: 4, twists: [] },
  };

  // After Ep 1: secretTraitor (+3) scores live; earlyRemoval waits for return or Final
  const after1 = tally(["yesAll", "noAll"], eps.slice(0, 1), picks, results, [], "2027-01-02");
  assert.equal(after1.yesAll.pre, 3);
  assert.equal(after1.noAll.pre, 0);
  assert.equal(
    after1.yesAll.lines.some((l) => l.label.includes("void")),
    false,
  );

  // After Ep 2: no new twists
  const after2 = tally(["yesAll", "noAll"], eps.slice(0, 2), picks, results, [], "2027-01-03");
  assert.equal(after2.yesAll.pre, 3);
  assert.equal(after2.noAll.pre, 0);

  // After Ep 3: Chalice halves noAll's episode banishment (+10 -> 5), yesAll gets plainSight +5
  const after3 = tally(["yesAll", "noAll"], eps.slice(0, 3), picks, results, [], "2027-01-07");
  assert.equal(after3.yesAll.pre, 6);
  assert.equal(after3.noAll.total, 5);

  // After Ep 4: earlyReturn settles earlyRemoval (+5) + shieldBlock (+5), duplicate plainSight ignored
  const after4 = tally(["yesAll", "noAll"], eps.slice(0, 4), picks, results, [], "2027-01-08");
  assert.equal(after4.yesAll.pre, 12);

  // After Final (Ep 5): secretPair + anyRecruit never happened -> noAll scores +10 at Final
  const after5 = tally(["yesAll", "noAll"], eps, picks, results, [], "2027-01-09");
  assert.equal(after5.yesAll.pre, 17); // 12 twists + 5 removed
  assert.equal(after5.noAll.pre, 11); // 6 (secretPair + anyRecruit) + 5 removed
});
test("late arrivals keep their first removal estimate at half value only before Episode 3", () => {
  const scores = tally(
    ["a", "b", "c", "d"],
    [
      { id: "2", date: "2027-01-02" },
      { id: "3", date: "2027-01-06" },
      { id: "4", date: "2027-01-08", final: true },
    ],
    {
      2: { a: { ...miss, removed: 5 }, b: miss },
      3: { a: { ...miss, removed: 0 }, c: { ...miss, removed: 5 } },
      4: { d: { ...miss, removed: 5 } },
    },
    { 2: r, 3: r, 4: r },
    [],
    "2027-01-12",
  );
  assert.equal(scores.a.pre, 2);
  assert.equal(scores.b.pre, 1);
  assert.equal(scores.c.pre, 0);
  assert.equal(scores.d.pre, 0);
});
test("catch-up window, strict standings, toggle, approvals, and Lone Wolf isolation", () => {
  const eps = [
    { id: "1", date: "2027-01-01", final: false, closed: true, noBan: true },
    { id: "2", date: "2027-01-02", final: false, closed: false, noBan: false },
    { id: "3", date: "2027-01-06", final: false, closed: false, noBan: false },
    { id: "4", date: "2027-01-07", final: false, closed: false, noBan: false },
    { id: "5", date: "2027-01-08", final: true, closed: true, noBan: false },
  ];
  assert.equal(isFinalWeek(eps[1], eps), false);
  assert.equal(isFinalWeek(eps[2], eps), true);
  assert.equal(isFinalWeek(eps[4], eps), true);
  assert.equal(catchUpCutoff(eps[1], eps), Date.parse("2027-01-06T19:00:00Z"));
  assert.equal(catchUpCutoff(eps[2], eps), null);
  assert.equal(canCatchUp(eps[1], eps, Date.parse("2027-01-02T20:30:00Z"), true), true);
  assert.equal(canCatchUp(eps[1], eps, Date.parse("2027-01-06T18:59:59Z"), true), true);
  assert.equal(canCatchUp(eps[1], eps, Date.parse("2027-01-06T19:00:00Z"), true), false);
  assert.equal(canCatchUp(eps[1], eps, Date.parse("2027-01-02T20:30:00Z"), false), false);

  const ep2 = [eps[1]];
  const ps2 = {
    2: {
      live: { ...p, offer: "" },
      other1: miss,
      other2: miss,
      late: { ...p, offer: "", catchUp: true },
    },
  };
  const rs2 = { 2: { ...r, offer: [] } };
  // Strict mode ignores unapproved catch-up pick and protects live Lone Wolf bonus (only 1 of 3 active!)
  const strict = tally(["live", "other1", "other2", "late"], ep2, ps2, rs2, [], "2027-01-03");
  assert.equal(strict.live.total, 30);
  assert.equal(strict.late.total, 0);
  assert.equal(strict.late.n, 0);
  assert.equal(strict.late.catchUpPts, 0);
  // Toggle on includes catch-up pick (and tags points/lines)
  const withCatchUp = tally(
    ["live", "other1", "other2", "late"],
    ep2,
    ps2,
    rs2,
    [],
    "2027-01-03",
    [],
    { includeCatchUp: true },
  );
  assert.equal(withCatchUp.live.total, 20);
  assert.equal(withCatchUp.late.total, 20);
  assert.equal(withCatchUp.late.catchUpPts, 20);
  assert.deepEqual(withCatchUp.late.catchUpEps, ["2"]);
  assert.equal(withCatchUp.late.lines.every((l) => l.catchUp && !l.approved), true);
  // Admin approval promotes late pick into strict standings with approved metadata
  const approved = tally(
    ["live", "other1", "other2", "late"],
    ep2,
    ps2,
    rs2,
    [],
    "2027-01-03",
    [],
    { approvals: { 2: { late: true } } },
  );
  assert.equal(approved.late.total, 20);
  assert.equal(approved.late.catchUpApprovedPts, 20);
  assert.deepEqual(approved.late.catchUpApprovedEps, ["2"]);
  assert.equal(approved.late.lines.every((l) => l.catchUp && l.approved), true);
});
test("targeted poisoned chalice halves positive episode totals (capped at 15 lost, rounded in victim's favour) and leaves untargeted players and negatives untouched", () => {
  const a = score({
    a: { ...p, chip: "Poisoned Chalice", rival: "d" },
    b: { ...miss, chip: "Dagger", target: "ban" },
    c: { ...p, offer: "" }, // 10 + 10 = 20 -> untargeted, stays 20
    d: { ...p, ban: "A", kill: "Y", offer: "", chip: "Split Vote", target: "ban", extra: "X" }, // 7 -> loses 3, keeps 4
  });
  assert.equal(a.a.total, 40);
  assert.equal(a.b.total, -5);
  assert.equal(a.c.total, 20);
  assert.equal(a.d.total, 4);
});
test("mutual chalices poison each other with no self-immunity", () => {
  const a = score({
    a: { ...p, offer: "", chip: "Poisoned Chalice", rival: "b" }, // 20 -> loses 10 -> 10
    b: { ...p, offer: "", chip: "Poisoned Chalice", rival: "a" }, // 20 -> loses 10 -> 10
    c: { ...p, offer: "" }, // untargeted -> 20
  });
  assert.equal(a.a.total, 10);
  assert.equal(a.b.total, 10);
  assert.equal(a.c.total, 20);
});
test("Safe Passage blocks both Poisoned Chalice and Betrayal, attackers gain nothing, and emits reveal line", () => {
  const a = score({
    victim: { ...miss, kill: "B", personalShield: true }, // 10 pts (murder hit, ban miss) + Safe Passage
    betrayer: { ...p, offer: "", chip: "Betrayal", rival: "victim" }, // hits ban, victim missed ban -> blocked, gets 0 from Betrayal
    poisoner: { ...p, offer: "", chip: "Poisoned Chalice", rival: "victim" }, // hits ban & kill -> blocked
  });
  assert.equal(a.victim.total, 10);
  assert.equal(a.betrayer.total, 20); // no +5 from Betrayal
  assert.equal(a.poisoner.total, 20);
  assert.ok(
    a.victim.lines.some((l) => l.label === "Safe Passage did its job!"),
  );
  // Victim played, so neither attacker gets a refund
  assert.equal(
    refund({ ...p, chip: "Poisoned Chalice", rival: "victim" }, r, { id: "2", final: false }, ["victim", "betrayer", "poisoner"]),
    false,
  );
  assert.equal(
    refund({ ...p, chip: "Betrayal", rival: "victim" }, r, { id: "2", final: false }, ["victim", "betrayer", "poisoner"]),
    false,
  );
});
test("Safe Passage can be played alongside a normal chip, is used even if unattacked, and refunds only if no ban and no kill", () => {
  const ep = { id: "2", final: false };
  const shieldedDagger = { ...p, offer: "", chip: "Dagger", target: "ban", personalShield: true };
  const res = tally(["a", "b"], [ep], { 2: { a: shieldedDagger, b: miss } }, { 2: r }, [], "2027-01-03");
  assert.equal(res.a.total, 30); // ban 20 (Dagger) + kill 10
  assert.equal(res.a.lines.some((l) => l.label === "Safe Passage did its job!"), false);
  assert.equal(refundShield(shieldedDagger, r, ep), false);
  assert.equal(refundShield(shieldedDagger, { ...r, ban: [], kill: [] }, ep), true);
  assert.equal(refundShield(shieldedDagger, { ...r, ban: [] }, ep), false);
  assert.equal(SHIELD_KEY, "S5");
});
test("Chalice refunds when victim did not play or when both departures are void, but not when both calls miss", () => {
  const ep = { id: "2", final: false };
  const ch = { ...miss, chip: "Poisoned Chalice", rival: "ghost" };
  assert.equal(refund({ ...ch, chip: "Betrayal" }, r, ep, ["a", "b"]), true);
  // Victim did not play -> refunded
  assert.equal(refund(ch, r, ep, ["a", "b"]), true);
  // Victim played, both calls missed -> NOT refunded
  assert.equal(refund({ ...miss, chip: "Poisoned Chalice", rival: "b" }, r, ep, ["a", "b"]), false);
  // No ban and no kill -> refunded
  assert.equal(refund({ ...miss, chip: "Poisoned Chalice", rival: "b" }, { ...r, ban: [], kill: [] }, ep, ["a", "b"]), true);
});
test("Chalice and Safe Passage saved on an episode later marked Final have no effect and do not count as used", () => {
  const finalEp = { id: "12", date: "2027-01-22", final: true, closed: false };
  const ch = { ...p, offer: "", chip: "Poisoned Chalice", rival: "b", personalShield: true };
  const victim = { ...p, offer: "", personalShield: true };
  const res = tally(
    ["a", "b"],
    [finalEp],
    { 12: { a: ch, b: victim } },
    { 12: r },
    [],
    "2027-01-23",
  );
  // No halving, no shield lines, both score normal 20 for Ep 12 (no late-arrival removed estimate on Final)
  assert.equal(res.a.log["12"], 20);
  assert.equal(res.b.log["12"], 20);
  assert.equal(res.a.pre, 0);
  assert.equal(res.b.pre, 0);
  assert.equal(res.b.lines.some((l) => l.label.includes("Chalice") || l.label.includes("Safe Passage")), false);
  // Does not count as used (refund/refundShield return true for Final)
  assert.equal(refund(ch, r, finalEp, ["a", "b"]), true);
  assert.equal(refundShield(ch, r, finalEp), true);
});
test("Clean Sweep awards a flat +20 bonus and preserves Lone Wolf bonuses", () => {
  // 4 players so a's ban+kill are both rare (+5 each): 10+5 + 10+5 + 20 = 50
  const a = score({
    a: { ...p, offer: "", chip: "Clean Sweep" },
    b: miss,
    c: miss,
    d: miss,
  });
  assert.equal(a.a.total, 50);
});
test("Recruitment is +20 right, -5 wrong when an offer occurs, and void when none occurs", () => {
  const noOffer = score({ a: { ...miss, offer: "D" } }, { ...r, offer: [] });
  assert.equal(noOffer.a.total, 0);
  const wrongOffer = score({ a: { ...miss, offer: "Z" } }, { ...r, offer: ["D"] });
  assert.equal(wrongOffer.a.total, -5);
  const rightOffer = score({ a: { ...miss, offer: "D" } }, { ...r, offer: ["D"] });
  assert.equal(rightOffer.a.total, 20);
});
test("Betrayal caps victim loss at 10 per episode while every successful betrayer gets +5", () => {
  const res = score({
    a: { ...p, offer: "", chip: "Betrayal", rival: "v" },
    b: { ...p, offer: "", chip: "Betrayal", rival: "v" },
    c: { ...p, offer: "", chip: "Betrayal", rival: "v" },
    v: miss,
  });
  assert.equal(res.a.total, 25);
  assert.equal(res.b.total, 25);
  assert.equal(res.c.total, 25);
  assert.equal(res.v.total, -10);
});
test("removing a player does not rewrite past Lone Wolf or Betrayal scores", () => {
  const ps = {
    2: {
      a: { ...p, chip: "Betrayal", rival: "b" },
      b: miss,
      c: miss,
    },
  };
  const before = tally(["a", "b", "c"], [{ id: "2" }], ps, { 2: r }, [], "2027-01-09");
  const after = tally(["a", "c"], [{ id: "2" }], ps, { 2: r }, [], "2027-01-09");
  assert.equal(after.a.total, before.a.total);
  assert.equal(after.c.total, before.c.total);
});

test("trial cards count distinct opponents today and the player's own best through today", () => {
  const today = "2027-01-02";
  const game = "TraitorTile";
  const row = { game, date: today, id: "me", points: 0 };
  const rows = [
    row,
    { ...row, id: "ivy", points: 10 },
    { ...row, id: "ivy", points: 10 },
    { ...row, id: "max", date: "2027-01-01" },
    { ...row, date: "2027-01-01", points: 6 },
    { ...row, date: "2027-01-03", points: 9 },
    { ...row, game: "Breakfast", points: 8 },
  ];
  assert.deepEqual(trialStats(rows, game, "me", today), { others: 1, best: 6 });
  assert.deepEqual(trialStats([row], game, "me", today), {
    others: 0,
    best: 0,
  });
  assert.deepEqual(trialStats(rows, "Spot", "me", today), {
    others: 0,
    best: null,
  });
});

test("practice days cannot change a confirmed final and the last week pays once", () => {
  const ep = [{ id: "8", date: "2027-01-08", final: true }];
  const rows = ["2026-12-30", "2027-01-07", "2027-01-09", "2027-01-20"].map(
    (date, i) => ({ id: i === 1 ? "a" : "b", date, points: 10 }),
  );
  const run = (date, results) =>
    tally(["a", "b"], ep, { 8: {} }, results, rows, date);
  assert.equal(run("2027-01-08", {}).a.total, 0);
  for (const day of ["2027-01-08", "2027-02-01"]) {
    const all = run(day, { 8: r });
    assert.equal(all.a.total, 0);
    assert.equal(all.b.total, 0);
    assert.equal(all.a.games, 10);
  }
});

import { additions } from "./monitor.ts";
test("only append fresh, consecutive UK evening listings with a known stage", () => {
  const checked = "2027-01-01T22:00:00Z",
    now = Date.parse(checked);
  const dates = schedule(
    [1, 2, 3].map((n) => ({
      season: 5,
      type: "regular",
      number: n,
      airdate: "2027-01-0" + n,
      airtime: "20:00",
      name: n === 3 ? "The Final" : "Episode " + n,
    })),
  );
  const feed = { dates, checked, scheduleAt: checked },
    existing = [{ id: "1", date: dates[1].date, final: false }];
  assert.deepEqual(
    additions(feed, existing, now).map((e) => [e.id, e.final]),
    [
      ["2", false],
      ["3", true],
    ],
  );
  assert.deepEqual(additions(feed, existing, now + 40 * 3600000), []);
  assert.deepEqual(additions({ ...feed, scheduleAt: "" }, existing, now), []);
  assert.deepEqual(additions(feed, [{ ...existing[0], final: true }], now), []);
  assert.deepEqual(
    additions(feed, [{ ...existing[0], date: "2027-01-02" }], now),
    [],
  );
  dates[3].final = false;
  assert.deepEqual(
    additions(feed, existing, now).map((e) => e.id),
    ["2"],
  );
  for (const change of [
    { date: "2027-02-30" },
    { date: "2027-01-01" },
    { time: "21:00" },
    { time: "TBC" },
    { final: true },
  ]) {
    assert.deepEqual(
      additions(
        { ...feed, dates: { ...dates, 2: { ...dates[2], ...change } } },
        existing,
        now,
      ),
      [],
    );
  }
  delete dates[2];
  assert.deepEqual(additions(feed, existing, now), []);
});

test("the castle rotates through 40 solo and 20 paired councils", () => {
  const all = Array.from({ length: 60 }, (_, i) => mystery(i));
  assert.equal(all.filter((b) => b.count === 2).length, 20);
  assert.equal(new Set(all.map((b) => JSON.stringify(b.clues))).size, 60);
  for (const { clues } of all)
    clues.forEach((c, i) => {
      assert.notEqual(c.a, i);
      assert.notEqual(c.b, i);
      assert.notEqual(c.a, c.b);
    });
});
import { shareLines, dailyText, squares } from "./games.ts";
test("daily share card only uses today's scores and aggregates the streak", () => {
  const rows = [
    { date: "2027-01-02", game: "TraitorTile", id: "me", points: 10 },
    { date: "2027-01-03", game: "ChestHunt", id: "me", points: 7 },
    { date: "2027-01-03", game: "Spot", id: "secretName", points: 10 },
  ];
  const text = shareLines(rows, "me", "2027-01-03").join(" ");
  assert.match(text, /The Armoury · 7\/10/);
  assert.match(text, /7\/40 · #2 today · 2 day streak/);
  assert.doesNotMatch(text, /secretName|10\/10/);
});

import {
  chipRoundLabel,
  chipRoundPrefix,
  formatRefreshEps,
  key,
  millisToUkTime,
  normalizeChipRefreshEps,
  ukDateTimeToMillis,
} from "./engine.ts";
import { buildRecapCard, pickDisplayRows, rankByScore } from "./cards.ts";

test("multiple chip-refresh episodes assign Rounds A-E and keep Chalice on S4", () => {
  assert.deepEqual(normalizeChipRefreshEps(undefined), [6]);
  assert.deepEqual(normalizeChipRefreshEps([]), []);
  assert.deepEqual(normalizeChipRefreshEps([14, 6, 10, 10, 1, 35, 18, 22]), [6, 10, 14, 18]);
  assert.equal(chipRoundPrefix("5", [6, 10, 14, 18]), "A");
  assert.equal(chipRoundPrefix("6", [6, 10, 14, 18]), "B");
  assert.equal(chipRoundPrefix("10", [6, 10, 14, 18]), "C");
  assert.equal(chipRoundPrefix("14", [6, 10, 14, 18]), "D");
  assert.equal(chipRoundPrefix("18", [6, 10, 14, 18]), "E");
  assert.equal(chipRoundLabel("10", [6, 10]), "Round III");
  assert.equal(formatRefreshEps([6]), "episode 6");
  assert.equal(formatRefreshEps([6, 10, 14]), "episodes 6, 10 and 14");
  assert.equal(formatRefreshEps([]), "");
  assert.equal(key({ id: "10" }, "Dagger", [6, 10]), "C0");
  assert.equal(key({ id: "10" }, "Poisoned Chalice", [6, 10]), "S4");
  assert.equal(key({ id: "5" }, "Betrayal", []), "A3");
});

test("ukDateTimeToMillis handles GMT and BST correctly and round-trips", () => {
  const winter = ukDateTimeToMillis("2027-01-01", "19:30");
  assert.equal(winter, Date.UTC(2027, 0, 1, 19, 30));
  assert.equal(millisToUkTime(winter), "19:30");
  const summer = ukDateTimeToMillis("2027-07-01", "20:00");
  assert.equal(summer, Date.UTC(2027, 6, 1, 19, 0));
  assert.equal(millisToUkTime(summer), "20:00");
  const midnight = ukDateTimeToMillis("2027-01-02", "00:15");
  assert.equal(millisToUkTime(midnight), "00:15");
});

test("recap cards compute tie-aware rank deltas, Top riser/scorer, and include viewer outside top 9", () => {
  const ids = Array.from({ length: 12 }, (_, i) => `p${String(i + 1).padStart(2, "0")}`);
  const eps = [
    { id: "1", date: "2027-01-01", final: false, closed: true, noBan: true },
    { id: "2", date: "2027-01-02", final: false, closed: false, noBan: false },
  ];
  const ps = { 1: {}, 2: {} };
  for (const id of ids) {
    ps[1][id] = { ban: "", kill: "", offer: "", original: ["A", "B", "C"], count: 3, removed: 4, side: "", stake: 0, last: [], target: "ban", chip: "", rival: "", extra: "" };
    ps[2][id] = { ban: id === "p12" ? "A" : "X", kill: id === "p12" ? "B" : "Y", offer: "", original: [], count: 0, removed: 0, side: "", stake: 0, last: [], target: "ban", chip: "", rival: "", extra: "" };
  }
  const rs = {
    1: { ban: [], kill: [], offer: [], original: ["A", "B", "C"], removed: 4, side: "", last: [], departed: [] },
    2: { ban: ["A"], kill: ["B"], offer: [], original: [], removed: 4, side: "", last: [], departed: [] },
  };
  const all = tally(ids, eps, ps, rs, [], "2027-01-02");
  const ranks = rankByScore([
    { id: "a", score: 20 },
    { id: "b", score: 20 },
    { id: "c", score: 10 },
  ]);
  assert.deepEqual([ranks.get("a"), ranks.get("b"), ranks.get("c")], [1, 1, 3]);
  const shown = pickDisplayRows(ids.map((id) => ({ id })), "p12", 10);
  assert.equal(shown.length, 10);
  assert.equal(shown[9].id, "p12");
  const card = buildRecapCard({
    mode: "series",
    scores: all,
    episodes: eps,
    players: ids,
    viewerId: "p12",
    leagueName: "Test Castle",
    weekStart: "2026-12-28",
    formatCap: (x) => x.toUpperCase(),
    spoilerNote: "Includes results up to Episode 2.",
  });
  assert.match(card.highlight || "", /Top scorer: P12/);
  assert.equal(card.rows.length, 10);
  assert.equal(card.rows[0].me, true);
  assert.equal(card.note, "Includes results up to Episode 2.");
});

import { assignCastSeats, resolveOriginalTraitors } from "./engine.ts";

test("dice-roll seats assign fairly, handle smaller casts and corrections, and score automatically", () => {
  const names = ["Ada", "Bea", "Cal", "Dion", "Esme"];
  const seats = assignCastSeats(names, [], () => 0);
  assert.equal(seats.length, 5);
  assert.deepEqual([...seats].sort(), [...names].sort());

  // Updating cast preserves existing seat order and appends new names
  const updated = assignCastSeats(["Ada", "Bea", "Cal", "Dion", "Finn"], seats, () => 0);
  assert.equal(updated.length, 5);
  assert.equal(updated.includes("Esme"), false);
  assert.equal(updated[4], "Finn");

  // Smaller cast wraps seats deterministically without duplicates
  const resolved = resolveOriginalTraitors(
    {
      ...p,
      original: [],
      count: 3,
      dice: [1, 6, 11], // all mod 5 == 0 -> wraps to 0, 1, 2
    },
    names,
  );
  assert.equal(resolved.fromDice, true);
  assert.deepEqual(resolved.names, ["Ada", "Bea", "Cal"]);

  // tally() scores dice picks automatically with clear dice label
  const res = tally(
    ["alice"],
    [{ id: "1", date: "2027-01-01", final: false, closed: true, noBan: true }],
    {
      1: {
        alice: {
          ...p,
          ban: "",
          kill: "",
          offer: "",
          original: [],
          count: 3,
          dice: [1, 2, 3],
        },
      },
    },
    {
      1: {
        ban: [],
        kill: [],
        offer: [],
        original: ["Ada", "Bea", "Cal"],
        removed: 4,
        side: "",
        last: [],
        departed: [],
      },
    },
    [],
    "2027-01-01",
    names,
  ).alice;
  // 3 hits (15) + all starting (10) + count (5) = 30
  assert.equal(res.total, 30);
  assert.ok(
    res.lines.some((l) => l.label === "Starting Traitors (🎲 dice) · 3 correct"),
  );
});

test("optional Shield winner pick scores +5 flat on Ep 2+ non-Final, supports multiple winners, and 0 on miss", () => {
  const eps = [
    { id: "1", date: "2027-01-01", final: false, closed: true, noBan: true },
    { id: "2", date: "2027-01-02", final: false, closed: false },
    { id: "3", date: "2027-01-03", final: false, closed: false },
    { id: "4", date: "2027-01-04", final: true, closed: true, noBan: true },
  ];
  const basePick = (shield) => ({
    ban: "",
    kill: "",
    extra: "",
    target: "ban",
    chip: "",
    rival: "",
    offer: "",
    shield,
    original: [],
    count: 3,
    removed: 0,
    side: "Faithful",
    stake: 0,
    last: [],
  });
  const scores = tally(
    ["alice", "bob", "cara"],
    eps,
    {
      "1": { alice: basePick("Ada") },
      "2": {
        alice: basePick("Bea"),
        bob: basePick("Cal"),
        cara: basePick("Dan"),
      },
      "3": { alice: basePick("Bea") },
      "4": { alice: basePick("Bea") },
    },
    {
      "1": { ban: [], kill: [], offer: [], shield: ["Ada"], original: [], removed: 0, side: "", last: [], departed: [] },
      "2": { ban: [], kill: [], offer: [], shield: ["Bea", "Cal"], original: [], removed: 0, side: "", last: [], departed: [] },
      "3": { ban: [], kill: [], offer: [], shield: [], original: [], removed: 0, side: "", last: [], departed: [] },
      "4": { ban: [], kill: [], offer: [], shield: ["Bea"], original: [], removed: 4, side: "Faithful", last: [], departed: [] },
    },
    [],
    "2027-01-05",
  );
  assert.equal(scores.alice.total, 5);
  assert.equal(scores.bob.total, 5);
  assert.equal(scores.cara.total, 0);
  assert.ok(scores.alice.lines.some((l) => l.round === "2" && l.label === "Shield · Bea" && l.value === 5));
  assert.ok(scores.alice.lines.some((l) => l.round === "3" && l.label === "Shield · none won" && l.value === 0));
});



test("trial counters use singular and plural", async () => {
  const { remaining } = await import("./games.ts");
  for (const noun of ["try", "attempt", "mistake"])
    assert.equal(remaining(1, noun), "1 " + noun + " left");
  assert.equal(remaining(2, "try"), "2 tries left");
});

test("daily text distinguishes missing scores from zero without sharing invites or answers", () => {
  for (let n = 0; n <= 10; n++) {
    const row = [...squares(n)];
    assert.equal(row.length, 5);
    assert.equal(row.reduce((v, c) => v + ["⬛", "🟨", "🟩"].indexOf(c), 0), n);
  }
  const date = "2027-01-01";
  const text = dailyText([
    {date, game: "TraitorTile", id: "a", points: 7, code: "SECRET", answer: "cloak"},
    {date, game: "Spot", id: "a", points: 0},
  ], "a", date);
  assert.ok(text.includes("Traitor Tile · 7/10\n🟩🟩🟩🟨⬛"));
  assert.ok(text.includes("Breakfast Tables · –/10\n⬜⬜⬜⬜⬜"));
  assert.ok(text.includes("Spot the Traitor · 0/10\n⬛⬛⬛⬛⬛"));
  assert.ok(text.endsWith("https://harrydbarnes.github.io/trust-no-one/trials/"));
  assert.doesNotMatch(text, /SECRET|cloak|invite/i);
});
test("series combines the short opening week and each subsequent best five", () => {
  const rows = Array.from({length: 12}, (_, i) => ({
    date: new Date(Date.UTC(2026, 11, 31 + i)).toISOString().slice(0, 10),
    id: "a", game: "TraitorTile", points: 8,
  }));
  const player = tally(["a"], [], {}, {}, rows, "2027-01-11").a;
  assert.equal(player.games, (3 + 5 + 1) * 8);
  assert.equal(player.weekly, 8);
  assert.equal(player.daily, 8);
});

test("trial reviews show local attempts and avoid inferring missed groups on another device", async () => {
  const { games } = await import("./games.ts");
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const date = "2027-01-01";
  const [words] = JSON.parse(atob(data));
  const records = new Map();
  const rows = ["TraitorTile", "Breakfast", "Spot", "ChestHunt"].map(game => ({
    game, date, points: 2, id: "viewer",
  }));
  const render = () => games(date, "viewer", rows, true);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: { getItem: key => records.get(key) ?? null },
  });
  try {
    for (const retired of ["Letter","Armoury","Cipher","Cauldron"])
      records.set("trials2:practiceviewer" + date + retired, JSON.stringify({guesses:["ghost"],points:10}));
    const other = render();
    assert.match(other, /Completed<strong>4 of 4/);
    assert.match(other, /Share as image/);
    assert.match(games(date, "viewer", rows.slice(0, 1), true), /Completed<strong>1 of 4/);
    assert.doesNotMatch(other,/class="letter exact"|Found in/);
    assert.doesNotMatch(other, />Missed<|No bonus|Words you missed/);
    assert.equal(other.match(/class="verdict /g).length, 5);
    assert.match(other, /Traitor<\/strong>\s*<b>False/);
    assert.match(other, /Faithful<\/strong>\s*<b>True/);
    const key = "trials2:practiceviewer" + date;
    records.set(key + "Breakfast", JSON.stringify({ solved: [2] }));
    records.set(key + "TraitorTile", JSON.stringify({ guesses: [words[9]] }));
    records.set(key + "ChestHunt", JSON.stringify({
      opened: [chestBoard(9).shield],
    }));
    const review = render();
    assert.match(review, /group2"><small>Seated/);
    assert.equal(review.match(/>Missed</g).length, 3);
    assert.match(review, /Found in 1 chest/);
    assert.match(review, /Cursed chest/);
    assert.match(review, /class="dispatch"/);
    assert.equal(review.match(/class="letter exact"/g).length, 5);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

test("every chest board has one plausible Shield and a single fixed false clue",()=>{
 const layouts=new Set();
 for(let i=0;i<60;i++){
   const board=chestBoard(i), {shield,curse,readings}=board;
   assert.deepEqual(board,chestBoard(i));
   layouts.add(readings.join());
   assert.notEqual(shield,curse);
   assert.deepEqual(cells.filter(j=>readings[j]!==steps(j,shield)),[curse]);
   assert.deepEqual(possibleShields(readings),[shield]);
   assert.deepEqual(cells.filter(j=>!readings[j]),[shield]);
 }
 assert.equal(layouts.size,60);
});
test("Traitor Tile help gives exactly one false clue for CLOAK and none for CLOUD",()=>{
  const shown = [2,0,0,0,0];
  assert.deepEqual(truth("CLOUD","CRANE"),shown);
  assert.deepEqual(truth("CLOAK","CRANE"),[2,0,1,0,0]);
});

test("every wrong tile row lies once, including duplicates, and winning rows never lie",()=>{
 const [words]=JSON.parse(atob(data));
 assert.deepEqual(truth("feast","eerie"),[0,2,0,0,0]);
 for(const [day,answer] of words.entries()){
  const date=new Date(Date.UTC(2026,11,23+day)).toISOString().slice(0,10);
  for(let i=0;i<8;i++) for(const guess of [...words,"eerie","aaaaa",answer.slice(0,4)+"x"]){
    const r=tileRow(answer,guess,date,i);
    assert.deepEqual(r,tileRow(answer,guess,date,i));
    assert.deepEqual(r.shown.flatMap((v,j)=>v===r.actual[j]?[]:[j]),guess===answer?[]:[r.lie]);
    assert.equal(r.shown.every(m=>m===2),guess===answer);
  }
 }
});

import { trophies,standings,insights } from "./trialStats.ts";
test("closed days honour tied finishers and a short opening week, with no practice or current day winners",()=>{
 const rows=["a","b"].flatMap(id=>[1,2,3].flatMap(d=>["Breakfast","TraitorTile","Spot","ChestHunt"].map(game=>({id,date:"2027-01-0"+d,game,points:10}))));
 const html=trophies([...rows,{id:"practice",date:"2026-12-31",game:"Spot",points:10},{id:"today",date:"2027-01-04",game:"Spot",points:10}],"2027-01-04","2027-01-25",id=>id);
 assert.match(html,/Yesterday’s Lord of the Castle.*40 pts<br>a · b/);
 assert.match(html,/Keeper of the Castle.*120 pts<br>a · b/);
 assert.match(html,/Ever Faithful · every trial<\/strong><br>a · b/);
 assert.doesNotMatch(html,/practice|today/);
});
test("weekly breakdown discards an entire weak day and retains a played zero",()=>{
 const rows=[4,5,6,7,8,9].map(d=>({id:"a",game:"Spot",points:d,date:"2027-01-0"+d}));
 rows.push({id:"a",date:"2027-01-09",points:0,game:"Breakfast"});
 const html=standings(rows,"weekly","2027-01-09",id=>id);
 assert.match(html,/35 pts/);
 assert.match(html,/Breakfast Tables<\/dt><dd>0/);
});
test("insights distinguish losses, unfinished starts and cross-league score copies",()=>{
 const r={game:"TraitorTile",date:"2027-01-01",event:"start"};
 const html=insights(["a","b"].map(id=>({...r,id})),[{...r,id:"a",points:0},{...r,id:"other",points:10}],"2027-01-02");
 assert.match(html,/50% complete · 0.0\/10/);
 assert.match(html,/1 unfinished/);
 assert.match(html,/0% solved/);
});

test("each trial tutorial runs once, can reopen and never plays a move", async () => {
  const { games, play, roomTutorial } = await import("./games.ts");
  const { tutorials, trialNames } = await import("./tutorials.ts");
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  const records = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true, value: {
      getItem: key => records.get(key) ?? null,
      setItem: (key, value) => records.set(key, value),
    },
  });
  const render = () => games("2027-01-02", "learner", [], true);
  const act = cmd => play(cmd, () => assert.fail("unexpected score"), () => assert.fail("unexpected start"));
  try {
    render();
    for (const game of Object.keys(trialNames)) {
      await act(game);
      render();
      const intro = roomTutorial();
      assert.equal(intro.game, game);
      assert.equal(intro.action, "Start trial");
      const demo = tutorials[game];
      const frames = demo.steps.map((_, i) => demo.draw(i));
      assert.equal(new Set(frames).size, 4);
      for (const frame of frames) assert.doesNotMatch(frame, /data-act|undefined/);
      await act("mark0");
      intro.finish();
      assert.equal(roomTutorial(), undefined);
      await act("help");
      assert.equal(roomTutorial().action, "Resume");
      roomTutorial().finish();
      await act("back");
      render();
      await act(game);
      render();
      assert.equal(roomTutorial(), undefined);
      await act("back");
    }
    assert.equal(records.size, 4);
    for (const key of records.keys()) assert.match(key, /^lesson/);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});

import { leagueAwards } from "./engine.ts";
import { trials } from "./experience.ts";

test("award holders reflect early picks and active late joiners only", () => {
  const players = ["a", "b"];
  const weekTwo = leagueAwards(players, players, { "1": { old: {} }, "4": { a: {} } });
  assert.ok(!("Master Detective" in weekTwo));
  assert.ok(!("Fashionably Late" in weekTwo));
  assert.ok(!("Fashionably Late" in leagueAwards(players, ["old"], {})));
  for (const episode of ["1", "2"]) {
    const mixed = leagueAwards(players, ["b", "old"], { [episode]: { a: {} } });
    assert.equal(mixed["Master Detective"], "pre");
    assert.equal(mixed["Fashionably Late"], "avg");
  }
});

test("weekly stats wait for a personal score and use the best five days", () => {
  const now = Date.parse("2027-01-10T12:00Z");
  const rows = [4,5,6,7,8,9].map(n => ({id:"a", game:"Spot", date:"2027-01-0"+n, points:n}));
  assert.equal(trials(rows, "b", now, false), "");
  assert.equal(trials(rows, "a", now + 86400000, false), "");
  assert.match(trials(rows, "a", now, false), /35<\/strong>Game points/);
  assert.match(trials(rows, "a", now, false), /9\/40/);
});

test("personal cabinets appear after a closed award and acknowledge ties once", () => {
  const rows = ["a","b","c"].map(id=>({id, date:"2027-01-05", game:"Spot", points:id==="c"?4:8}));
  const view = (id, date, seen=0) => trophies(rows,date,"2027-01-25",name=>name,id,seen);
  assert.equal(view("a","2027-01-05"), "");
  assert.doesNotMatch(view("c","2027-01-06"), /Trophy cabinet/);
  for (const id of ["a","b"]) {
    assert.match(view(id,"2027-01-06"), /won a new trophy/);
    assert.doesNotMatch(view(id,"2027-01-06",1), /won a new trophy/);
  }
});

test("daily image data excludes invite details and distinguishes zero from unplayed", async () => {
  const { dailyResult } = await import("./games.ts");
  const date = "2027-01-03";
  const rows = [
    { id:"me", date, game:"Spot", points:0, code:"PRIVATE" },
    { id:"me", date, game:"Breakfast", points:7, answer:"SECRET" },
    { id:"other", date, game:"Spot", points:9 },
    { id:"me", date:"2027-01-02", game:"Spot", points:10 },
  ];
  const r = dailyResult(rows, "me", date);
  assert.deepEqual([r.total, r.rank, r.completed, r.streak], [7, 2, 2, 2]);
  assert.deepEqual(r.games.map(g => g.points), [undefined, 7, 0, undefined]);
  assert.doesNotMatch(JSON.stringify(r), /PRIVATE|SECRET|other/);
});

test("old rehearsals keep progress and use official cast and opening rules", async () => {
  const { upgradeRehearsal, updateDraftFields } = await import("./rehearsal.ts");
  const cast = "Ada Bea Cal Dion Esme Finn Gus Hope Ivan Joy Kit Lou Max Nell Oscar Pip Quinn Ruby Sam Tess".split(" ");
  const e = { id: "1", date: "2027-01-01", closed: false };
  const pick = { original: ["Ada", "Bea"], last: [], offer: "Gus", ban: "Ada", kill: "Cal", chip: "Dagger" };
  const state = { cast, eps: [e], ps: {1:{Ada:pick}}, rs:{}, games:[{points:9}] };
  const defaults = [{ ...e, closed: true, noBan: true }];
  upgradeRehearsal(state, defaults);
  assert.equal(state.cast.length, 23);
  assert.deepEqual(state.ps[1].Ada.original, ["Amiel", "Amiyna"]);
  assert.deepEqual([pick.offer, pick.ban, pick.kill, pick.chip], ["Courtney", "", "", ""]);
  assert.deepEqual(state.games, [{points:9}]);
  const fields = { o0:"Ada", kill:"Bea", chip:"Dagger", offer:"Hope" };
  updateDraftFields(fields, e, state.cast);
  assert.deepEqual([fields.o0, fields.offer, fields.kill, fields.chip], ["Amiel","Curtis","",""]);
  const played = { ...state, cast, rs:{1:{departed:["Ada"]}} };
  upgradeRehearsal(played, defaults);
  assert.deepEqual(played.rs[1].departed, ["Amiel"]);
  const custom = { ...state, cast:["A","B"] };
  upgradeRehearsal(custom, defaults);
  assert.deepEqual(custom.cast, ["A","B"]);
});

import { newResults, sealPhase } from "./episodeStatus.ts";

test("watching early doesn't consume a later episode reveal, even at zero points", () => {
  const visit = { seen: 2, scored: ["1"], rank: 1, total: 0, openEp: "3" };
  assert.deepEqual(newResults(visit, ["1"]), []);
  assert.deepEqual(newResults(visit, ["1", "2"]), ["2"]);
  assert.deepEqual(newResults({ ...visit, scored: ["1", "2"] }, ["1", "2"]), []);
});

test("catch-up supports out-of-order publication and older visit records", () => {
  const old = { seen: 2, rank: 1, total: 10, openEp: "3" };
  assert.deepEqual(newResults(old, ["1", "2", "3"]), ["3"]);
  const early = { ...old, seen: 4, scored: ["1", "3"] };
  assert.deepEqual(newResults(early, ["1", "2", "3", "4"]), ["2", "4"]);
});

test("a published check with no departures still opens the seal", () => {
  assert.equal(sealPhase(false, 3599999), "airing");
  assert.equal(sealPhase(false, 3600000), "pending");
  assert.equal(sealPhase(true, 30000), "ready");
  assert.equal(sealPhase(true, 3600001), "ready");
  assert.equal(sealPhase(false, 0, true), "pending");
});

import { buildPickPayload, finalizePickTarget } from "./engine.ts";

test("buildPickPayload always produces a Firestore-valid target except Dagger/Split Vote awaiting popup choice", () => {
  const openEp = { id: "2", final: false, closed: false, noBan: false };

  // No chip (e.g. Ep 2 late arrival) defaults target to "ban" so Firestore never rejects ""
  const late = buildPickPayload(openEp, { ban: "A", kill: "B", removed: "2" });
  assert.equal(late.target, "ban");
  assert.equal(late.removed, 2);
  assert.equal(late.ban, "A");
  assert.equal(late.kill, "B");
  assert.equal(late.chip, "");

  // Missing ban field falls back to "" instead of undefined
  assert.equal(buildPickPayload(openEp, { kill: "B" }).ban, "");

  // Dagger & Split Vote on open episode leave target blank until user chooses via popup
  assert.equal(buildPickPayload(openEp, { ban: "A", kill: "B", chip: "Dagger" }).target, "");
  assert.equal(buildPickPayload(openEp, { ban: "A", kill: "B", chip: "Split Vote" }).target, "");
  assert.equal(buildPickPayload(openEp, { ban: "A", kill: "B", chip: "Dagger", target: "kill" }).target, "kill");
  assert.equal(buildPickPayload(openEp, { ban: "A", kill: "B", chip: "Split Vote", target: "ban" }).target, "ban");

  // Other chips & Safe Passage default target to "ban"
  for (const chip of ["Clean Sweep", "Betrayal", "Poisoned Chalice"]) {
    const row = buildPickPayload(openEp, { ban: "A", kill: "B", chip, rival: "sam" });
    assert.equal(row.target, "ban", chip);
    assert.equal(row.rival, "sam", chip);
  }
  const safe = buildPickPayload(openEp, { ban: "A", kill: "B", personalShield: "1" });
  assert.equal(safe.target, "ban");
  assert.equal(safe.personalShield, true);

  // Closed (ban-only), noBan (kill-only), final, and catch-up
  const banOnly = buildPickPayload({ id: "2", final: false, closed: true, noBan: false }, { ban: "A", kill: "B", chip: "Dagger" });
  assert.equal(banOnly.target, "ban");
  assert.equal(banOnly.kill, "");
  const killOnly = buildPickPayload({ id: "2", final: false, closed: false, noBan: true }, { ban: "A", kill: "B", chip: "Dagger" });
  assert.equal(killOnly.target, "kill");
  assert.equal(killOnly.ban, "");
  const finalPick = buildPickPayload({ id: "8", final: true, closed: true, noBan: true }, { side: "Traitors", stake: "15", last0: "A", last1: "B", chip: "Dagger", rival: "sam", personalShield: "1" });
  assert.equal(finalPick.chip, "");
  assert.equal(finalPick.rival, "");
  assert.equal(finalPick.personalShield, false);
  assert.equal(finalPick.target, "ban");
  assert.deepEqual(finalPick.last, ["A", "B"]);
  const catchUp = buildPickPayload(openEp, { ban: "A", kill: "B", chip: "Dagger", personalShield: "1" }, true);
  assert.equal(catchUp.chip, "");
  assert.equal(catchUp.personalShield, false);
  assert.equal(catchUp.catchUp, true);
  assert.equal(catchUp.target, "ban");

  // finalizePickTarget repairs any blank or invalid target before saving
  assert.equal(finalizePickTarget({ ...late, target: "" }).target, "ban");
  assert.equal(finalizePickTarget({ ...late, target: "invalid" }).target, "ban");
  assert.equal(finalizePickTarget({ ...late, target: "kill" }).target, "kill");
});

import { shouldShowHowToPlayReminder } from "./engine.ts";

test("shouldShowHowToPlayReminder stops after 2 dismissals except first episode of each week (excluding Ep 3)", () => {
  const eps = [
    { id: "1", date: "2027-01-01" }, // Fri (week of 2026-12-28)
    { id: "2", date: "2027-01-02" }, // Sat (week of 2026-12-28)
    { id: "3", date: "2027-01-04" }, // Mon (week of 2027-01-04) - Ep 3 excluded
    { id: "4", date: "2027-01-05" }, // Tue (week of 2027-01-04)
    { id: "5", date: "2027-01-11" }, // Mon (week of 2027-01-11) - first in week
    { id: "6", date: "2027-01-12" }, // Tue (week of 2027-01-11)
  ];
  assert.equal(shouldShowHowToPlayReminder(eps[1], eps, 0), true);
  assert.equal(shouldShowHowToPlayReminder(eps[1], eps, 1), true);
  assert.equal(shouldShowHowToPlayReminder(eps[2], eps, 2), false); // Ep 3 excluded
  assert.equal(shouldShowHowToPlayReminder(eps[3], eps, 2), false); // 2nd ep of week
  assert.equal(shouldShowHowToPlayReminder(eps[4], eps, 2), true);  // 1st ep of new week
  assert.equal(shouldShowHowToPlayReminder(eps[5], eps, 3), false); // 2nd ep of new week
});


