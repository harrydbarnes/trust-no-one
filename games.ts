import {
  mystery,
  statement,
  candidates,
  conflict,
  seats,
  armourScore,
  letterScore,
  tableScore,
} from "./trials.ts";
import { ask, trials } from "./experience.ts";
import data from "./puzzles.json" with { type: "json" };
import dictionary from "./words5.json" with { type: "json" };
const real = new Set(dictionary.split(" "));
const [words, tables, pots] = JSON.parse(atob(data));
const rosters = [
  ["Agnes", "Bram", "Cora", "Dev", "Elin"],
  ["June", "Arthur", "Kit", "Mabel", "Hugh"],
  ["Nico", "Wren", "Nina", "Basil", "Iris"],
  ["Jasper", "Lena", "Grace", "Rory", "Otis"],
];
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

const meta: Record<string, string[]> = {
  Letter: [
    "The library",
    "Intercept a five-letter message from the Traitors.",
    "M5 8h38v30H5z M5 9l19 16L43 9 M5 38l14-17 M43 38L29 21 M20 25a4 4 0 1 0 8 0a4 4 0 1 0-8 0",
  ],
  Breakfast: [
    "The great hall",
    "Find four secret links between sixteen words.",
    "M11 24a13 13 0 1 0 26 0a13 13 0 1 0-26 0 M18 5h12 M18 43h12 M5 18v12 M43 18v12 M24 16v16 M16 24h16",
  ],
  Spot: [
    "The council",
    "Read five statements. Find who’s lying.",
    "M4 42Q8 6 24 4Q40 6 44 42L30 38L24 44L18 38Z M13 25Q24 9 35 25Q31 39 24 39Q17 39 13 25Z M18 26l3 1 M30 26l-3 1",
  ],
  Armoury: [
    "The armoury",
    "Forge words using the gold letter.",
    "M24 4L42 10Q42 35 24 44Q6 35 6 10Z M24 11L28 17L24 32L20 17Z M16 29h16 M24 29v8",
  ],
};
const art = (k: string) =>
  '<svg class="engraving" viewBox="0 0 48 48" aria-hidden="true"><path d="' +
  meta[k][2] +
  '"/></svg>';
const levels = ["Open", "Guarded", "Secret", "Cryptic"];
const explain: Record<string, string> = {
  Letter:
    '<div class="example"><span class="letter exact">C</span><span class="letter near">R</span><span class="letter">O</span></div>For example, if the message is CHIRP and you try CROWN, C is correct and R belongs elsewhere. Filled means right place. Dashed means right letter, wrong place. Underlined means absent or no copies left. Tap the letters and press Enter. Guess any valid five-letter word. The answer belongs in the castle.<p>Six tries. Score 10, 9, 8, 6, 4 or 2 points. Miss all six for zero.</p>',
  Breakfast:
    '<div class="example">♜ &nbsp; PAWN · KING · ROOK · BISHOP</div>These are chess pieces. Tap four place cards and seat them together. Selected words turn gold. Each word belongs to one table. The links range from simple sets to hidden phrases.<p>Earn 2 points per table. Finish all four for 2 extra with no mistakes or 1 extra with one. Four mistakes end the game. Keep your earned points.</p>',
  Spot: '<div class="example">“Both are on the same side.”</div>If the speaker is Faithful, the pair share a role. If the speaker is a Traitor, their roles differ. Faithful always tell the truth. Traitors always lie. An “if” statement is false only when its condition holds and its conclusion fails.<p>Mark your suspicions, then accuse the required number together. Score 10 first time, 5 second time or zero after two misses.</p>',
  Armoury:
    '<div class="example">SHI<b>E</b>LD · ST<b>E</b><b>E</b>L</div>Tap the letters or type, then select Submit word. Use only the seven letters shown. Include the gold letter at the centre of the shield in every word. Repeat letters freely. Four or more letters, no proper names. Look for a hidden word that uses all seven letters.<p>Four letters earn half a point, five or more earn 1. Use all seven different letters for a one-off bonus point. Round the total down, up to 10. At 10 points your score is sealed automatically. You can pause until midnight UK time or bank a smaller score early.</p>',
};
let guide = false;
function notes(k: string) {
  try {
    return JSON.parse(localStorage.getItem(prefix + k) || "null");
  } catch {
    return null;
  }
}
const lesson = () =>
  "lesson2:" + prefix.slice(0, prefix.lastIndexOf(date)) + mode;
export function remaining(n: number, noun: string) {
  return n + " " + (n === 1 ? noun : noun === "try" ? "tries" : noun + "s") + " left";
}
function progress(k: string, z: any) {
  if (!z) return "";
  if (z.points != null) return "Save result";
  if (k === "Letter") return remaining(6 - z.guesses.length, "try");
  if (k === "Breakfast") return z.solved.length + "/4 tables seated";
  if (k === "Spot") return remaining(2 - z.errors, "attempt");
  return armourScore(z.guesses) + "/10 points forged";
}
export function squares(points?: number) {
  if (points == null) return "⬜".repeat(5);
  return "🟩".repeat(Math.floor(points / 2)) +
    "🟨".repeat(points % 2) + "⬛".repeat(5 - Math.ceil(points / 2));
}
export function dailyText(rows: any[], user: string, d: string) {
  return [
    "🏰 Trust No One · Castle Trials",
    ...shareLines(rows, user, d, true),
    "Reckon you can beat me?",
    "https://harrydbarnes.github.io/trust-no-one/",
  ].join("\n");
}
export function shareLines(rows: any[], user: string, d: string, emoji = false) {
  const totals = new Map<string, number>();
  const mine = rows.filter((g) => g.date === d && g.id === user);
  for (const g of rows)
    if (g.date === d) totals.set(g.id, (totals.get(g.id) || 0) + g.points);
  const total = totals.get(user) || 0;
  const rank = 1 + [...totals.values()].filter((v) => v > total).length;
  return [
    new Date(d).toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      timeZone: "Europe/London",
    }),
    ...Object.keys(labels).map((k) => {
      const points = mine.find((g) => g.game === k)?.points;
      const row = emoji ? squares(points) + " " : "";
      return labels[k] + " · " + row + (points ?? "–") + "/10";
    }),
    total +
      "/40 · #" +
      rank +
      " today · " +
      streak(
        d,
        rows.filter((g) => g.id === user),
      ).current +
      " day streak",
  ];
}
function hub(
  rows: any[],
  history: ReturnType<typeof streak>,
  total: number,
  now: number,
  closed: boolean,
) {
  const keys = Object.keys(labels),
    saved = (k: string) => done.find((g) => g.game === k);
  const ongoing = keys
    .filter((k) => !saved(k) && notes(k))
    .sort((a, b) => (notes(b).t || 0) - (notes(a).t || 0));
  const next = ongoing[0] || keys.find((k) => !saved(k));
  function comparison(k: string) {
    const points = saved(k).points;
    const peers = rows.filter(
      (g) => g.date === date && g.game === k && g.id !== id,
    );
    const best = trialStats(
      rows.filter((g) => g.date < date),
      k,
      id,
      date,
    ).best;
    return (
      "<strong>Sealed · " +
      points +
      "/10</strong><p>" +
      (peers.length
        ? "#" +
          (1 + peers.filter((g) => g.points > points).length) +
          " of " +
          (peers.length + 1) +
          " finishers"
        : "First to finish") +
      (best !== null && points > best
        ? " · New personal best!"
        : points === 10
          ? " · Perfect score!"
          : "") +
      "</p>"
    );
  }
  const recent =
    finished && saved(finished)
      ? '<section class="panel finish" role="status"><h2>' +
        labels[finished] +
        "</h2>" +
        '<div class="resultScore">' + comparison(finished) + "</div>" +
        answer(finished) +
        '<div class="resultActions">' +
        (next ? button(next, "Next trial · " + labels[next], "primary") : "") +
        button("back", "Show all games") + "</div>" +
        "</section>"
      : "";
  return (
    recent +
    '<section class="trialHead"><div class="eyebrow">' +
    new Date(date).toLocaleDateString("en-GB", {
      weekday: "long",
      day: "numeric",
      month: "short",
      timeZone: "Europe/London",
    }) +
    (date < "2027-01-01" ? " · Practice only" : " · Best five days count") +
    "</div><h1>" +
    (total === 40
      ? "Perfect day ✦"
      : done.length === 4
        ? "All four sealed"
        : "The castle trials") +
    "</h1><strong>" +
    done.length +
    "/4 sealed · " +
    total +
    "/40 pts · " +
    history.current +
    " day streak</strong><p>" +
    (done.length
      ? "Streak secured."
      : "Finish one to start or keep your streak.") +
    " New trials at midnight UK.</p>" +
    (ongoing.length && !recent
      ? button(ongoing[0], "Continue · " + labels[ongoing[0]], "primary")
      : "") +
    (done.length
      ? '<div class="dailyActions"><button data-act="dailyShare" class="primary">Share results</button> <button data-act="dailyCard">Save card</button></div>'
      : "") +
    '</section><div class="rooms">' +
    keys
      .sort((a, b) => Number(!!saved(a)) - Number(!!saved(b)))
      .map((k) => {
        const [room, desc] = meta[k],
          z = notes(k),
          stats = trialStats(rows, k, id, date);
        return (
          '<section class="room ' +
          k +
          '"><div class="row"><div><small class="eyebrow">' +
          room +
          "</small><h3>" +
          labels[k] +
          "</h3></div>" +
          art(k) +
          "</div>" +
          (saved(k)
            ? comparison(k) +
              "<details><summary>Review solution</summary>" +
              answer(k) +
              "</details>"
            : "<p>" +
              desc +
              "</p><small>" +
              (progress(k, z) || "Up to 10 pts") +
              " · " +
              stats.others +
              " finished" +
              (stats.best === null ? "" : " · Best " + stats.best + "/10") +
              "</small>" +
              button(k, z ? "Resume →" : "Play →", "primary")) +
          "</section>"
        );
      })
      .join("") +
    '</div><div class="streak trialRecord"><div><strong>' +
    history.best +
    "</strong>Best streak</div><div><strong>" +
    history.full +
    "</strong>Full days</div></div>" +
    trials(rows, id, now, closed)
  );
}
const labels: Record<string, string> = {
  Letter: "The Traitors’ Letter",
  Breakfast: "Breakfast Tables",
  Spot: "Spot the Traitor",
  Armoury: "The Armoury",
};
let date = "",
  id = "",
  mode = "",
  prefix = "",
  idx = 0,
  x: any,
  done: any[];
const button = (v: string, t: string, c = "") =>
  `<button type="button" data-act="game:${v}" class="${c}">${t}</button>`;
const key = () => prefix + mode;
const persist = () => {
  try {
    localStorage.setItem(key(), JSON.stringify({ ...x, t: Date.now() }));
  } catch {}
};
const field = (limit: number) =>
  `<form id="puzzle"><input aria-label="Your word" readonly inputmode="none" name="word" maxlength="${limit}" required pattern=" *[a-zA-Z]+ *" autocomplete="off" autocorrect="off" autocapitalize="characters" spellcheck="false">${limit === 5 ? "" : '<button class="primary">Submit word</button>'}</form>`;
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
    const { answer, clues, count } = mystery(idx),
      names = rosters[idx % 4];
    const describe = (m: number) =>
      seats(m)
        .map((i) => names[i])
        .join(" and ");
    return (
      "<p>" +
      describe(answer) +
      (count === 1 ? " lied." : " both lied.") +
      "</p>" +
      '<div class="verdicts">' +
      clues.map((c, j) => {
        const liar = seats(answer).includes(j);
        return `<div class="verdict ${liar ? "lie" : ""}">
          <strong>${names[j]} · ${liar ? "Traitor" : "Faithful"}</strong>
          <b>${liar ? "False" : "True"}</b>
          <p>${statement(c, names)}</p></div>`;
      }).join("") + "</div>" +
      "<details><summary>Why no other answer works</summary>" +
      candidates(count)
        .filter((m) => m !== answer)
        .map((m) => {
          const j = conflict(clues, m);
          return (
            "<p>If " +
            describe(m) +
            " were guilty, " +
            names[j] +
            (seats(m).includes(j)
              ? " would be a Traitor telling the truth."
              : " would be Faithful but lying.") +
            "</p>"
          );
        })
        .join("") +
      "</details>"
    );
  }
  // Other devices can see the score without having this browser’s attempts.
  const record = notes(k);
  const guesses: string[] = Array.isArray(record?.guesses)
    ? record.guesses.filter((w: unknown) => typeof w === "string" && /^[a-z]+$/.test(w))
    : [];
  if (k === "Armoury") {
    const answers: string[] = pots[idx][1];
    const found = guesses.filter(w => answers.includes(w));
    const missed = answers.filter(w => !found.includes(w));
    const bonus = found.some(w => new Set(w).size === 7);
    return `<div class="forgeResult">
      <small>All seven letters</small>
      <strong>${answers.find(w => new Set(w).size === 7)?.toUpperCase()}</strong>
      ${found.length ? `<p>${found.length} ${found.length === 1 ? "word" : "words"} found · ${bonus ? "+1 bonus earned" : "No bonus"}</p>
      <p>${found.join(" · ")}</p>` : ""}
      ${missed.length ? `<details><summary>${found.length ? "Words you missed" : "Possible words"} (${missed.length})</summary>
      <p class="wordList">${missed.join(" · ")}</p></details>` : ""}
    </div>`;
  }
  if (k === "Letter") {
    return `<div class="dispatch"><span aria-hidden="true">T</span>
      <small>The secret word</small><strong>${words[idx].toUpperCase()}</strong></div>
      <div class="guesses">${guesses.filter(w => w.length === 5).map(hints).join("")}</div>`;
  }
  if (k === "Breakfast") {
    return '<div class="seatingPlan">' + tables[idx].map(([link, group]: [string, string[]], i: number) => {
      const status = Array.isArray(record?.solved)
        ? (record.solved.includes(i) ? "Seated" : "Missed") : levels[i];
      return `<div class="solved group${i}"><small>${status}</small>
        <strong>${link}</strong>${group.join(" · ")}</div>`;
    }).join("") + "</div>";
  }
  return "";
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
  const storage =
    "trials2:" +
    (demo ? "practice" + i + d : "live:" + (leagueId || i) + ":" + d + ":");
  if (prefix !== storage) {
    mode = finished = "";
    // The letter is unchanged. Other trials now have different boards.
    const key = storage + "Letter",
      legacy = localStorage.getItem(key.slice("trials2:".length));
    if (legacy && !localStorage.getItem(key)) localStorage.setItem(key, legacy);
  }
  date = d;
  id = i;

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
  if (!mode || done.some((g) => g.game === mode)) {
    mode = "";
    return hub(rows, history, total, now, closed);
  }
  x = notes(mode) || {
    guesses: [],
    selected: [],
    solved: [],
    errors: 0,
  };
  let html =
    button("back", "‹ All games") +
    '<div class="eyebrow roomTitle">' +
    meta[mode][0] +
    " · Up to 10 points</div><h2>" +
    labels[mode] +
    "</h2>";
  if (guide || !localStorage.getItem(lesson()))
    return (
      '<section class="panel lesson">' +
      html +
      art(mode) +
      "<h3>" +
      meta[mode][1] +
      "</h3>" +
      explain[mode] +
      button("start", notes(mode) ? "Resume" : "Start trial", "primary") +
      "</section>"
    );
  html += button("help", "How to play", "quiet");
  if (x.points != null)
    return (
      html +
      "<p>Result ready · " +
      x.points +
      "</p>" +
      button("retry", "Save result")
    );
  if (mode === "Letter")
    html +=
      "<p>" + remaining(6 - x.guesses.length, "try") + " · Filled means correct, dashed means misplaced.</p>" +
      '<div class="guesses">' + x.guesses.map(hints).join("") + "</div>" +
      field(5) +
      '<div class="letterKeys">' +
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
      button("erase", "Delete") + button("submit", "Enter", "primary") +
      "</div>";
  if (mode === "Spot") {
    const { count, clues } = mystery(idx);
    const marks = x.marks || [];
    html +=
      "<p>" +
      (count === 1 ? "One Traitor lies." : "Two Traitors both lie.") +
      " All Faithful tell the truth. " +
      remaining(2 - x.errors, "attempt") +
      ".</p><small>Tap a name to cycle through suspect, Faithful and unmarked.</small>" +
      clues
        .map(
          (c, j) =>
            '<div class="testimony">' +
            button(
              "mark" + j,
              suspects[j] + " · " + ["?", "Suspect", "Faithful"][marks[j] || 0],
              ["", "accused", "trusted"][marks[j] || 0],
            ) +
            "<span>“" +
            statement(c, suspects) +
            "”</span></div>",
        )
        .join("") +
      '<p role="status">' +
      (x.note || "") +
      "</p>" +
      button(
        "accuse",
        "Accuse · " + marks.filter((m: number) => m === 1).length + "/" + count,
        "primary",
      );
  }
  if (mode === "Breakfast")
    html +=
      "<p>Choose four related words. " +
      remaining(4 - x.errors, "mistake") +
      ".</p>" +
      '<p class="gold">' +
      (x.note || "") +
      "</p>" +
      x.solved
        .map(
          (k: number) =>
            '<p class="solved group' +
            k +
            '">' +
            levels[k] +
            " · " +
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
            : `<button type="button" data-act="game:tile${j}" style="--size:${Math.min(3.5, 29 / w.length)}vw" class="${x.selected.includes(w) ? "active" : ""}" aria-pressed="${x.selected.includes(w)}">${w}</button>`,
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
  if (mode === "Armoury")
    html +=
      '<p>Tap or type at least four letters. Always include the gold letter. Repeats allowed.</p><div class="brew">' +
      Array.from(pots[idx][0] as string, (c, j) =>
        button("letter" + j, c.toUpperCase(), "orb orb" + j),
      ).join("") +
      '</div><div class="row"><strong>' +
      x.guesses.length +
      (x.guesses.length === 1 ? " word · " : " words · ") +
      armourScore(x.guesses) +
      "/10 pts</strong>" +
      button("erase", "⌫ Delete") +
      "</div>" +
      field(24) +
      "<p>" +
      x.guesses.join(" · ") +
      (x.guesses.some((w: string) => new Set(w).size === 7)
        ? " · All seven! +1"
        : "") +
      '</p><p role="status">' +
      (armourScore(x.guesses) >= 8
        ? "Nearly there. The armoury is yours."
        : armourScore(x.guesses) >= 5
          ? "Halfway to a full set."
          : x.guesses.length >= 3
            ? "Keep forging. The shield is taking shape."
            : "Use every letter in one word for +1.") +
      "</p>" +
      button("back", "Pause until later", "quiet pauseTrial") +
      (x.guesses.length
        ? button(
            "finish",
            "Bank " +
              armourScore(x.guesses) +
              (armourScore(x.guesses) === 1 ? " point" : " points"),
            "bankTrial",
          )
        : "");
  return '<section class="panel trial trial' + mode + '">' + html + "</section>";
}
export async function play(
  v: string,
  save: (g: string, date: string, points: number) => Promise<void>,
) {
  if (Object.hasOwn(labels, v)) {
    guide = false;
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
  if (v === "help") {
    guide = true;
    return;
  }
  if (v === "start") {
    localStorage.setItem(lesson(), "yes");
    guide = false;
    persist();
    return;
  }
  if (guide || !localStorage.getItem(lesson())) return;
  if (mode === "Letter" && (v.startsWith("key") || v === "erase")) {
    const input = document.querySelector<HTMLInputElement>("[name=word]")!;
    input.value =
      v === "erase"
        ? input.value.slice(0, -1)
        : (input.value + v.slice(3)).slice(0, 5);
    return;
  }
  if (mode === "Armoury" && (v.startsWith("letter") || v === "erase")) {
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
      .value.trim()
      .toLowerCase();
    if (x.guesses.includes(w)) throw Error("Already guessed.");
    if (mode === "Letter") {
      if (w.length !== 5) throw Error("Use five letters.");
      if (!real.has(w) && w !== words[idx])
        throw Error("Not in the word list.");
      x.guesses.push(w);
      if (w === words[idx]) x.points = letterScore(x.guesses.length);
      else if (x.guesses.length === 6) x.points = 0;
    } else {
      if (w.length < 4) throw Error("Use at least four letters.");
      if (!w.includes(pots[idx][0][0]))
        throw Error("Include the gold " + pots[idx][0][0].toUpperCase() + ".");
      if ([...w].some((c) => !pots[idx][0].includes(c)))
        throw Error("Use only letters on the shield.");
      if (!pots[idx][1].includes(w))
        throw Error("That word isn’t in this dictionary. Try another.");
      x.guesses.push(w);
      if (armourScore(x.guesses) === 10) x.points = 10;
    }
  }
  if (v === "finish") {
    if (
      !(await ask(
        "Bank " +
          armourScore(x.guesses) +
          "/10 and end today’s Armoury? You cannot add more words after banking. Cancel to keep playing or pause instead.",
      ))
    )
      return;
    x.points = armourScore(x.guesses);
  }
  if (v.startsWith("mark")) {
    const j = +v.slice(4);
    x.marks ??= [];
    x.marks[j] = ((x.marks[j] || 0) + 1) % 3;
  }
  if (v === "accuse") {
    const { answer, count } = mystery(idx);
    const accusation = (x.marks || []).reduce(
      (m: number, v: number, j: number) => (v === 1 ? m | (1 << j) : m),
      0,
    );
    if (seats(accusation).length !== count)
      throw Error(
        "Mark exactly " + count + " suspect" + (count === 1 ? "" : "s") + ".",
      );
    if (x.previous === accusation)
      throw Error("You’ve tried that accusation. No attempt lost.");
    if (accusation === answer) x.points = x.errors ? 5 : 10;
    else if (++x.errors === 2) x.points = 0;
    else {
      x.previous = accusation;
      x.note =
        "Incorrect · reconsider " +
        seats(accusation)
          .map((j) => rosters[idx % 4][j])
          .join(" and ") +
        ". One attempt left.";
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
    const attempt = x.selected.slice().sort().join("|");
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
    if (x.errors === 4 || x.solved.length === 4)
      x.points = tableScore(x.solved.length, x.errors);
  }
  persist();
  if (x.points != null) {
    await save(mode, date, x.points);
    finished = mode;
    mode = "";
  }
}
