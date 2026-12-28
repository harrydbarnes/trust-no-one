import { ask, trials } from "./experience.ts";
import data from "./puzzles.json" with { type: "json" };
import dictionary from "./words5.json" with { type: "json" };
const real = new Set(dictionary.split(" "));
const [words, tables, pots] = JSON.parse(atob(data));
const rosters = [
  ["Agnes", "Bram", "Cora", "Dev", "Elin"],
  ["June", "Arthur", "Kit", "Mabel", "Hugh"],
  ["Nico", "Wren", "Nina", "Basil", "Iris"],
  ["Jasper", "Lena", "Grace", "Rory", "Casper"],
];
const suspects = rosters[0];
const mysterySeed = () => (idx < 30 ? (idx + 20) % 30 : idx);
export function streak(d: string, rows: { date: string; game: string }[]) {
  const byDay = new Map<string, Set<string>>();
  for (const r of rows) {
    if (r.date > d) continue;
    if (!byDay.has(r.date)) byDay.set(r.date, new Set());
    byDay.get(r.date)!.add(r.game);
  }
  let run = 0,
    best = 0,
    previous = -Infinity,
    full = 0;
  for (const date of [...byDay.keys()].sort()) {
    const t = Date.parse(date);
    run = t - previous === 86400000 ? run + 1 : 1;
    previous = t;
    best = Math.max(run, best);
    if (byDay.get(date)!.size === 4) full++;
  }
  return {
    current: Date.parse(d) - previous <= 86400000 ? run : 0,
    best,
    full,
  };
}

function originalMystery(seed: number) {
  let n = seed + 372;
  const roll = (m: number) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return Math.floor((n / 4294967296) * m);
  };
  while (true) {
    let liar = roll(5);
    let clues = suspects.map((_, i) => {
      let other = (i + 1 + roll(4)) % 5;
      return { other, accuse: (i === liar) !== (other === liar) };
    });
    let solutions = suspects.filter((_, j) =>
      clues.every(
        ({ other, accuse }, i) => ((other === j) === accuse) === (i !== j),
      ),
    );
    if (
      solutions.length === 1 &&
      clues.some((c) => c.accuse) &&
      clues.filter((c) => c.accuse).length > 1
    )
      return { liar, clues };
  }
}
// Twelve turns per seat in each 60-puzzle cycle. Keep the six published
// puzzles (23–28 December, seeds 20–25) intact for players mid-game.
const seats = Array.from({ length: 60 }, (_, i) => i % 5);
let shuffleSeed = 5713;
for (let i = seats.length - 1; i > 0; i--) {
  shuffleSeed = (Math.imul(1664525, shuffleSeed) + 1013904223) >>> 0;
  const j = Math.floor((shuffleSeed / 4294967296) * (i + 1));
  [seats[i], seats[j]] = [seats[j], seats[i]];
}
for (let i = 20; i <= 25; i++) {
  const seat = originalMystery(i).liar;
  const j = seats.findIndex((v, k) => v === seat && (k < 20 || k >= i));
  [seats[i], seats[j]] = [seats[j], seats[i]];
}
export function mystery(seed: number) {
  const original = originalMystery(seed);
  const liar = seats[seed % seats.length];
  // Rotate speakers and the people they refer to together.
  const shift = (liar - original.liar + 5) % 5;
  const clues = original.clues.map((_, i) => {
    const clue = original.clues[(i + 5 - shift) % 5];
    return { ...clue, other: (clue.other + shift) % 5 };
  });
  return { liar, clues };
}
const labels: Record<string, string> = {
  Cipher: "Cipher",
  Tables: "Four Tables",
  Spot: "Spot the Traitor",
  Cauldron: "Cauldron",
};
let date = "",
  id = "",
  mode = "",
  prefix = "",
  idx = 0,
  x: any,
  done: any[],
  practice = false;
const button = (v: string, t: string, c = "") =>
  `<button type="button" data-act="game:${v}" class="${c}">${t}</button>`;
const key = () => prefix + mode;
const persist = () => localStorage.setItem(key(), JSON.stringify(x));
const field = (limit: number) =>
  `<form id="puzzle"><label>Your word<input name="word" maxlength="${limit}" required pattern="[a-zA-Z]+" autocomplete="off"></label><button class="primary">Submit word</button></form>`;
function hints(guess: string) {
  let letters = words[idx].split(""),
    a = guess.split(""),
    marks: string[] = a.map((c, i) => {
      if (letters[i] === c) {
        letters[i] = "";
        return "exact";
      }
      return "";
    });
  return (
    "<div>" +
    a
      .map((c, i) => {
        let k = letters.indexOf(c);
        if (!marks[i] && k >= 0) {
          marks[i] = "near";
          letters[k] = "";
        }
        return (
          '<span class="letter ' +
          marks[i] +
          '" aria-label="' +
          c +
          " " +
          (marks[i] || "absent") +
          '">' +
          c +
          "</span>"
        );
      })
      .join("") +
    "</div>"
  );
}
function tiles(): string[] {
  const list: string[] = tables[idx]
    .flatMap((g: any) => g[1])
    .sort((a: string, b: string) => a.slice(1).localeCompare(b.slice(1)));
  let n = (x?.shuffle || 0) + idx * 17;
  if (x?.shuffle)
    for (let i = list.length - 1; i > 0; i--) {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      const j = n % (i + 1);
      [list[i], list[j]] = [list[j], list[i]];
    }
  return list;
}
function answer(k: string) {
  if (k === "Spot") {
    const { liar, clues } = mystery(mysterySeed()),
      names = rosters[idx % 4];
    const witnesses = clues.flatMap((c, j) =>
      c.other === liar && c.accuse ? [names[j]] : [],
    );
    return (
      "<p>" +
      names[liar] +
      " lied. " +
      witnesses.join(" and ") +
      " correctly accused " +
      names[liar] +
      ", who falsely accused " +
      names[clues[liar].other] +
      ". Every other statement fits.</p>"
    );
  }
  if (k === "Cauldron") {
    const found =
      JSON.parse(localStorage.getItem(prefix + k) || "{}").guesses || [];
    return (
      "<details><summary>More possible words</summary>" +
      pots[idx][1]
        .filter((w: string) => !found.includes(w))
        .slice(0, 16)
        .join(", ") +
      "</details>"
    );
  }
  const text =
    k === "Cipher"
      ? "The word was " + words[idx].toUpperCase()
      : k === "Tables"
        ? tables[idx]
            .map((g: any) => g[0] + ": " + g[1].join(", "))
            .join("<br>")
        : "";
  return text && "<p>" + text + "</p>";
}
export function trialStats(
  rows: { id: string; date: string; game: string; points: number }[],
  game: string,
  player: string,
  date: string,
) {
  const peers = new Set<string>();
  let best: number | null = null;
  for (const row of rows) {
    if (row.game !== game || row.date > date) continue;
    if (row.id === player) best = Math.max(best ?? 0, row.points);
    else if (row.date === date) peers.add(row.id);
  }
  return { others: peers.size, best };
}
let finished = "";
export const inRoom = () => !!mode;
export function games(
  d: string,
  i: string,
  rows: any[],
  demo: boolean,
  leagueId = "",
  now = Date.now(),
  closed = false,
) {
  const storage = demo
    ? "practice" + i + d
    : "live:" + (leagueId || i) + ":" + d + ":";
  if (prefix !== storage) mode = finished = "";
  date = d;
  id = i;
  practice = demo;
  prefix = storage;
  idx =
    ((((Date.parse(d) - Date.UTC(2026, 11, 23)) / 86400000) % 60) + 60) % 60;
  done = rows.filter((g) => g.id === i && g.date === d);
  const suspects = rosters[idx === 0 ? 0 : idx % rosters.length];
  const history = streak(
    d,
    rows.filter((g) => g.id === i),
  );
  const total = done.reduce((n, g) => n + g.points, 0);
  const titles: Record<string, string[]> = {
    Cipher: ["The library", "Decipher a five-letter word in six guesses.", "✒"],
    Tables: [
      "The great hall",
      "Seat sixteen words at four hidden tables.",
      "♜",
    ],
    Spot: ["The council", "Examine five statements. Expose one liar.", "♟"],
    Cauldron: ["The kitchens", "Brew ten words with a shared letter.", "♨"],
  };
  const top = `<div class="hall"><div class="eyebrow">Daily games · ${new Date(d).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" })}</div>
 <h1>${done.length === 4 ? "All four rooms complete" : "The castle trials"}</h1>
 <div class="row"><span>${done.length} of 4 rooms</span><strong>${total} / 40 points</strong></div>
 <progress max="40" value="${total}" aria-label="Daily points"></progress>
 <div class="streak"><div><strong>${history.current}</strong>Day streak</div><div><strong>${history.best}</strong>Best streak</div><div><strong>${history.full}</strong>Full days</div></div>
 <small>${done.length === 4 ? "All four sealed. Come back tomorrow." : done.length ? "Streak secured. Finish all four for a full day." : "Finish any trial today to keep your streak."}</small>
 <p>Game points are separate. Weekly leaders earn 10 league points each on Monday. The last week ends at the final deadline.</p></div>`;
  if (!mode || done.some((g) => g.game === mode))
    return (
      (finished && done.some((g) => g.game === finished)
        ? `<section class="panel finish"><div class="eyebrow">${labels[finished]}</div><h2>${done.find((g) => g.game === finished).points}/10 game points</h2>${answer(finished)}${
            done.length < 4
              ? button(
                  Object.keys(labels).find(
                    (k) => !done.some((g) => g.game === k),
                  )!,
                  "Next trial",
                  "primary",
                )
              : "<strong>All four rooms complete ✓</strong>"
          }${button("back", "Show all games")}</section>`
        : "") +
      top +
      (done.length === 4
        ? '<button class="primary" data-act="dailyCard">Save spoiler-free results card</button>'
        : "") +
      trials(rows, i, now, closed) +
      '<div class="rooms">' +
      Object.keys(labels)
        .map((k) => {
          const saved = done.find((g) => g.game === k),
            begun = localStorage.getItem(prefix + k);
          const [room, desc, symbol] = titles[k];
          const { others, best } = trialStats(rows, k, i, d);
          const record = best === null ? "" : " · Your best " + best + "/10";
          return `<section class="room ${saved ? "complete" : ""}"><div class="row"><small class="eyebrow">${room}</small><span class="sigil" aria-hidden="true">${saved ? "✓" : symbol}</span></div><h3>${labels[k]}</h3><p>${desc}</p><small class="trialStats">${others} other ${others === 1 ? "player" : "players"} finished today${record}</small>${saved ? "<strong>Sealed · " + saved.points + " / 10</strong>" + answer(k) : button(k, begun ? "Resume →" : "Enter →", "primary")}</section>`;
        })
        .join("") +
      "</div>"
    );
  x = JSON.parse(localStorage.getItem(key()) || "null") || {
    guesses: [],
    selected: [],
    solved: [],
    errors: 0,
  };
  let html =
    button("back", "‹ All games") +
    '<div class="eyebrow roomTitle">' +
    titles[mode][0] +
    " · Up to 10 points</div><h2>" +
    labels[mode] +
    "</h2>";
  if (x.points != null)
    return (
      html +
      "<p>Result ready · " +
      x.points +
      "</p>" +
      button("retry", "Save result")
    );
  if (mode === "Cipher")
    html +=
      "<p>Five-letter castle word · " +
      (6 - x.guesses.length) +
      " tries left. A filled tile is correct; a dashed circle is misplaced.</p>" +
      '<div class="guesses">' +
      x.guesses.map(hints).join("") +
      "</div>" +
      (x.guesses.length
        ? '<p class="used">Letters tried · ' +
          [...new Set<string>(x.guesses.join("").split(""))]
            .sort()
            .join(" ")
            .toUpperCase() +
          "</p>"
        : "") +
      field(5) +
      '<div class="cipherKeys">' +
      ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
        .map(
          (row) =>
            "<div>" +
            [...row]
              .map((c) => {
                const used = x.guesses.some((w: string) => w.includes(c)),
                  exact = x.guesses.some((w: string) =>
                    [...w].some((l, i) => l === c && words[idx][i] === l),
                  );
                return button(
                  "key" + c,
                  c.toUpperCase(),
                  exact
                    ? "right"
                    : used
                      ? words[idx].includes(c)
                        ? "near"
                        : "absent"
                      : "",
                );
              })
              .join("") +
            "</div>",
        )
        .join("") +
      button("erase", "Delete") +
      "</div>";
  if (mode === "Spot")
    html +=
      "<p>Exactly one liar. Everyone else tells the truth. Choose the liar. " +
      (2 - x.errors) +
      " attempts left.</p>" +
      mystery(mysterySeed())
        .clues.map(
          ({ other, accuse }, j) =>
            '<div class="line">' +
            (x.cleared === j
              ? "✓ " + suspects[j] + " · Faithful"
              : button("suspect" + j, suspects[j])) +
            " “" +
            ((idx + j) % 3 === 0 && idx !== 0
              ? (accuse ? "Don’t trust " : "I trust ") + suspects[other]
              : suspects[other] +
                " is " +
                (accuse ? "a Traitor" : "Faithful")) +
            ".”</div>",
        )
        .join("");
  if (mode === "Tables")
    html +=
      "<p>Choose four related words. " +
      (4 - x.errors) +
      " mistakes left.</p>" +
      '<p class="gold">' +
      (x.note || "") +
      "</p>" +
      x.solved
        .map(
          (k: number) =>
            '<p class="solved group' +
            k +
            '">' +
            tables[idx][k][0] +
            " · " +
            tables[idx][k][1].join(", ") +
            "</p>",
        )
        .join("") +
      '<div class="tiles">' +
      tiles()
        .map((w, j) =>
          x.solved.some((k: number) => tables[idx][k][1].includes(w))
            ? ""
            : `<button type="button" data-act="game:tile${j}" class="${x.selected.includes(w) ? "active" : ""}" aria-pressed="${x.selected.includes(w)}">${w}</button>`,
        )
        .join("") +
      "</div><br>" +
      '<div class="row">' +
      button("shuffle", "Shuffle") +
      button("clear", "Clear selection") +
      "</div>" +
      button(
        "group",
        "Seat these four · " + x.selected.length + "/4",
        "primary",
      );
  if (mode === "Cauldron")
    html +=
      '<p>Tap or type at least four letters. Always include the gold letter. Repeats allowed.</p><div class="brew">' +
      Array.from(pots[idx][0] as string, (c, j) =>
        button("letter" + j, c.toUpperCase(), "orb orb" + j),
      ).join("") +
      '</div><div class="row"><strong>' +
      x.guesses.length +
      " / 10 words</strong>" +
      button("erase", "⌫ Delete") +
      "</div>" +
      field(24) +
      "<p>" +
      x.guesses.join(" · ") +
      "</p>" +
      button(
        "finish",
        "Bank " +
          x.guesses.length +
          (x.guesses.length === 1 ? " point" : " points"),
      );
  return '<section class="panel">' + html + "</section>";
}
export async function play(
  v: string,
  save: (g: string, date: string, points: number) => Promise<void>,
) {
  if (Object.hasOwn(labels, v)) {
    finished = "";
    mode = v;
    return;
  }
  if (v === "back") {
    finished = "";
    mode = "";
    return;
  }
  if (!mode) return;
  if (mode === "Cipher" && (v.startsWith("key") || v === "erase")) {
    const input = document.querySelector<HTMLInputElement>("[name=word]")!;
    input.value =
      v === "erase"
        ? input.value.slice(0, -1)
        : (input.value + v.slice(3)).slice(0, 5);
    return;
  }
  if (mode === "Cauldron" && (v.startsWith("letter") || v === "erase")) {
    const input = document.querySelector<HTMLInputElement>("[name=word]")!;
    input.value =
      v === "erase"
        ? input.value.slice(0, -1)
        : (input.value + pots[idx][0][+v.slice(6)]).slice(0, 24);
    return;
  }
  if (v === "submit") {
    let w = document
      .querySelector<HTMLInputElement>("[name=word]")!
      .value.toLowerCase();
    if (x.guesses.includes(w)) throw Error("Already guessed.");
    if (mode === "Cipher") {
      if (w.length !== 5) throw Error("Use five letters.");
      if (!real.has(w) && w !== words[idx])
        throw Error("Not in the word list.");
      x.guesses.push(w);
      if (w === words[idx]) x.points = Math.min(10, 14 - 2 * x.guesses.length);
      else if (x.guesses.length === 6) x.points = 0;
    } else {
      if (!pots[idx][1].includes(w))
        throw Error("Check the letters, length and dictionary.");
      x.guesses.push(w);
      if (x.guesses.length === 10) x.points = 10;
    }
  }
  if (v === "finish" && (await ask("Finish today’s Cauldron?")))
    x.points = x.guesses.length;
  if (v.startsWith("suspect")) {
    if (+v.slice(7) === mystery(mysterySeed()).liar)
      x.points = x.errors ? 5 : 10;
    else {
      x.cleared = +v.slice(7);
      if (++x.errors === 2) x.points = 0;
    }
  }
  if (v === "shuffle") x.shuffle = (x.shuffle || 0) + 1;
  if (v === "clear") x.selected = [];
  if (v.startsWith("tile")) {
    let w = tiles()[+v.slice(4)];
    x.note = "";
    if (x.selected.includes(w))
      x.selected = x.selected.filter((a: string) => a !== w);
    else if (x.selected.length < 4) x.selected.push(w);
  }
  if (v === "group") {
    if (x.selected.length !== 4) throw Error("Pick four words.");
    const attempt = x.selected.toSorted().join("|");
    x.attempts ??= [];
    if (x.attempts.includes(attempt))
      throw Error("You already tried that group. No mistake charged.");
    x.attempts.push(attempt);
    let k = tables[idx].findIndex((g: any) =>
      x.selected.every((w: string) => g[1].includes(w)),
    );
    if (k >= 0) {
      x.solved.push(k);
      x.note = "Table seated.";
    } else {
      x.errors++;
      x.note = tables[idx].some(
        (g: any) =>
          x.selected.filter((w: string) => g[1].includes(w)).length === 3,
      )
        ? "One word away."
        : "Those four don’t belong together.";
    }
    x.selected = [];
    if (x.errors === 4) x.points = 0;
    if (x.solved.length === 4) x.points = 10 - 2 * x.errors;
  }
  persist();
  if (x.points != null) {
    await save(mode, date, x.points);
    finished = mode;
    mode = "";
  }
}
