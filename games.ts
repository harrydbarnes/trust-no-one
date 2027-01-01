import {
  mystery,
  statement,
  candidates,
  conflict,
  seats,
  chestScore,
  chestBoard,
  cells,
  steps,
  tileRow,
  tileScore,
  tableScore,
} from "./trials.ts";
import { trials } from "./experience.ts";
import data from "./puzzles.json" with { type: "json" };
import dictionary from "./words5.json" with { type: "json" };
const real = new Set(dictionary.split(" "));
const [words, tables] = JSON.parse(atob(data));
export function groupNames(date:string):string[]{
 const board=(Date.parse(date)-Date.UTC(2026,11,23))/86400000;
 return tables[board%tables.length].map((g:[string,string[]])=>g[0]);
}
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
  TraitorTile: [
    "The library",
    "Guess the castle word. One false colour per wrong guess.",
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
  ChestHunt: [
    "The armoury",
    "Find the Shield. One cursed chest lies.",
    "M24 4L42 10Q42 35 24 44Q6 35 6 10Z M24 11L28 17L24 32L20 17Z M16 29h16 M24 29v8",
  ],
};
const art = (k: string) =>
  '<svg class="engraving" viewBox="0 0 48 48" aria-hidden="true"><path d="' +
  meta[k][2] +
  '"/></svg>';
const levels = ["Open", "Guarded", "Secret", "Cryptic"];
const explain: Record<string, string> = {
  TraitorTile:
    '<p>Guess the five-letter castle word in eight tries. Press Enter to guess. Keys show which letters you’ve tried.</p><p><strong>Trust no colour completely</strong></p><p>On every wrong guess, four tiles tell the truth and one shows a false colour. It can be a different tile each time. A winning row always tells the truth.</p><p>Green means right place, a gold ring means elsewhere and a line means absent or no copies left.</p><details><summary>See an example</summary><p>You guess CRANE. Only C is green. The other four letters are underlined.</p><p><strong>CLOUD</strong> cannot be the answer. All five clues would be true.</p><p><strong>CLOAK</strong> could fit. A should have a gold ring because it belongs elsewhere. That gives you exactly one false clue.</p><p>Check each possible answer against every earlier row. Each row must have exactly one false clue.</p></details><details><summary>Scoring</summary><p>Solve in one or two tries for 10 points. Each extra try costs one point, down to 4 on try eight. Unsolved scores 0.</p>',
  Breakfast:
    '<div class="example">♜ &nbsp; PAWN · KING · ROOK · BISHOP</div>These are chess pieces. Tap four place cards and seat them together. Selected words turn gold. Each word belongs to one table.<details><summary>Scoring</summary><p>Earn 2 points per table. Finish all four for 2 extra with no mistakes or 1 extra with one. Four mistakes end the game. Keep your earned points.</p>',
  Spot: '<div class="example">“Both are on the same side.”</div>If the speaker is Faithful, the pair share a role. If the speaker is a Traitor, their roles differ. Faithful always tell the truth. Traitors always lie. Tap to mark each suspect, then accuse them together. Marking Faithful is optional. “If A, then B” is false only when A is true and B is false.<details><summary>Scoring</summary><p>Score 10 first time, 5 second time or zero after two misses.</p>',
  ChestHunt:
    "<p>Open a chest to find the Shield. Each empty chest tells you how many steps away it is. Count up, down, left and right. Two across and one up makes 3.</p><p>Exactly one empty chest is cursed. Its number is always wrong. Compare several clues before you trust them. Use the arrow keys to move and Enter to open.</p><details><summary>Scoring</summary><p>Find the Shield in 1 or 2 opens for 10 points. Opens 3 to 8 earn 9, 8, 7, 6, 5 or 4. From 9 onwards you earn 3. The winning chest counts.</p>",
};
let guide = false;
import {clockText} from "./trialStats.ts";
let ticking:number|undefined;
let activeRoom=false;
let logEvent:((game:string,event:string,fields?:Record<string,number|boolean>)=>void)|undefined;
function tick(){
 if(activeRoom && !document.hidden && ticking===undefined)ticking=performance.now();
}
export function pauseRoom(){
 if(ticking!==undefined){
  x.elapsed=(x.elapsed||0)+performance.now()-ticking;
  ticking=undefined;
  if(x.guesses?.length||x.opened?.length||x.marks?.length||x.selected?.length||x.attempts?.length)persist();
 }
 activeRoom=false;
}
if(typeof document!=="undefined" && document.addEventListener){
 document.addEventListener("visibilitychange",()=>{
  if(document.hidden && activeRoom){pauseRoom();activeRoom=true}
  else tick()
 });
 window.addEventListener("pagehide",()=>{if(activeRoom){pauseRoom();activeRoom=true}});
 window.addEventListener("pageshow",tick);
}
function recordKey(k:string){return "trialTimes:"+prefix.slice(0,prefix.lastIndexOf(date))+k}
function times(k:string):Record<string,number>{
 try{return JSON.parse(localStorage.getItem(recordKey(k))||"{}")||{}}catch{return {}}
}
function timeLine(k:string){
 const records=times(k), t=records[date], g=notes(k);
 const best=Math.min(...Object.values(records).filter(v=>v>0));
 return (k==="TraitorTile"&&g?.guesses?.length===1&&g.points===10?"<p>✦ First guess · Bullseye</p>":"")+
 (g?.seconds?"<p>Active time · "+clockText(g.seconds)+(t&&best===t?" · Personal best":"")+"</p>":"")
}
function notes(k: string) {
  try {
    const record = JSON.parse(localStorage.getItem(prefix + k) || "null");
    if (
      k === "ChestHunt" &&
      (!Array.isArray(record?.opened) ||
        !record.opened.every((i: number) => cells.includes(i)))
    )
      return null;
    if (
      k === "TraitorTile" &&
      (!Array.isArray(record?.guesses) ||
        !record.guesses.every(
          (w: string) => typeof w === "string" && /^[a-z]{5}$/.test(w),
        ))
    )
      return null;
    return record;
  } catch {
    return null;
  }
}
const lesson = () =>
  "lesson2:" + prefix.slice(0, prefix.lastIndexOf(date)) + mode;
export function remaining(n: number, noun: string) {
  return (
    n + " " + (n === 1 ? noun : noun === "try" ? "tries" : noun + "s") + " left"
  );
}
function progress(k: string, z: any) {
  if (!z) return "";
  if (z.points != null) return "Save result";
  if (k === "TraitorTile") return remaining(8 - z.guesses.length, "try");
  if (k === "Breakfast") return z.solved.length + "/4 tables seated";
  if (k === "Spot") return remaining(2 - z.errors, "attempt");
  return z.opened.length + " opened";
}
export function squares(points?: number) {
  if (points == null) return "⬜".repeat(5);
  return (
    "🟩".repeat(Math.floor(points / 2)) +
    "🟨".repeat(points % 2) +
    "⬛".repeat(5 - Math.ceil(points / 2))
  );
}
export function dailyText(rows: any[], user: string, d: string) {
  return [
    "🏰 Trust No One · Castle Trials",
    ...shareLines(rows, user, d, true),
    "Reckon you can beat me?",
    "https://harrydbarnes.github.io/trust-no-one/",
  ].join("\n");
}
export function shareLines(
  rows: any[],
  user: string,
  d: string,
  emoji = false,
) {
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
      ? '<section class="panel finish" tabindex="-1" role="status"><h2>' +
        labels[finished] +
        "</h2>" +
        '<div class="resultScore">' +
        comparison(finished) + timeLine(finished) +
        "</div>" +
        answer(finished) +
        '<div class="resultActions">' +
        (next ? button(next, "Next trial · " + labels[next], "primary") : "") +
        button("back", "Show all games") +
        "</div>" +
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
          (saved(k) ? " completed" : " playable") +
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
              button(k, z ? "Resume" : "Play", "primary")) +
          "</section>"
        );
      })
      .join("") +
    '</div><div class="streak trialRecord"><div><strong>' +
    history.best +
    "</strong>Best streak</div><div><strong>" +
    history.full +
    "</strong>Full days</div></div>" +
    '<details class="panel honours"><summary>My fastest solves</summary><small>Personal records on this device. Time never affects points.</small>'+
    keys.map(k=>{const t=Math.min(...Object.values(times(k)).filter(n=>n>0));return '<p>'+labels[k]+' · '+(isFinite(t)?clockText(t):'–')+'</p>'}).join('')+'</details>'+
    trials(rows, id, now, closed)
  );
}
const labels: Record<string, string> = {
  TraitorTile: "Traitor Tile",
  Breakfast: "Breakfast Tables",
  Spot: "Spot the Traitor",
  ChestHunt: "The Armoury",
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
const marks = ["absent", "elsewhere", "correct"];
function hints(guess: string, row: number, review = false) {
  const { actual, shown, lie } = tileRow(words[idx], guess, date, row);
  const tiles = [...guess]
    .map((c, i) => {
      const falseTile = review && i === lie;
      const label = marks[shown[i]] + (falseTile ? ", lie" : "");
      return `<span role="img" aria-label="${c}, ${label}" class="letter ${["", "near", "exact"][shown[i]]}${falseTile ? " liarTile" : ""}">${c}</span>`;
    })
    .join("");
  const note =
    review && lie >= 0
      ? `<small>Tile ${lie + 1} lied · actually ${marks[actual[lie]]}</small>`
      : "";
  return `<div>${tiles}${note}</div>`;
}

const position = (i: number) => "ABCDE"[i % 5] + (Math.floor(i / 5) + 1);
function chests(opened: number[], review = false) {
  const { shield, curse, readings } = chestBoard(idx);
  const last = opened[opened.length - 1];
  const summary = review
    ? `Shield at ${position(shield)}. Cursed chest ${position(curse)} says ${readings[curse]}, actually ${steps(curse, shield)}.`
    : last == null
      ? "Open any chest to start."
      : `${position(last)} shows ${readings[last]} · ${opened.length} opened`;
  const grid = cells
    .map((i) => {
      const seen = opened.includes(i);
      const cursed = review && i === curse;
      const win = review && i === shield;
      const text = win
        ? "Shield"
        : cursed
          ? "Cursed, " + readings[i]
          : seen
            ? "Shows " + readings[i]
            : "Closed";
      const tag = review ? "span" : "button";
      const attrs = review
        ? 'role="img"'
        : `type="button" data-act="game:chest${i}" aria-disabled="${seen}"`;
      const face = win
        ? '<svg aria-hidden="true" width="28" height="30" viewBox="0 0 32 34"><path fill="currentColor" d="M16 1L30 6Q30 25 16 33Q2 25 2 6Z"/></svg>'
        : seen || cursed
          ? readings[i]
          : '<i aria-hidden="true"></i>';
      return `<${tag} ${attrs} aria-label="Chest ${position(i)}, ${text}" class="coffer ${win ? "shieldFound" : cursed ? "cursed" : seen ? "revealed" : ""}">${face}</${tag}>`;
    })
    .join("");
  return `<p role="status">${summary}</p><div class="chestGrid" role="group" aria-label="Chests, columns A to E, rows 1 to 5">${grid}</div>`;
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
      clues
        .map((c, j) => {
          const liar = seats(answer).includes(j);
          return `<div class="verdict ${liar ? "lie" : ""}">
          <strong>${names[j]} · ${liar ? "Traitor" : "Faithful"}</strong>
          <b>${liar ? "False" : "True"}</b>
          <p>${statement(c, names)}</p></div>`;
        })
        .join("") +
      "</div>" +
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
    ? record.guesses.filter(
        (w: unknown) => typeof w === "string" && /^[a-z]+$/.test(w),
      )
    : [];
  if (k === "ChestHunt") {
    const opened = record?.opened || [];
    return (
      (opened.length
        ? `<strong>Found in ${opened.length} ${opened.length === 1 ? "chest" : "chests"}</strong>`
        : "") + chests(opened, true)
    );
  }
  if (k === "TraitorTile") {
    return `<div class="dispatch"><span aria-hidden="true">T</span>
      <small>The secret word</small><strong>${words[idx].toUpperCase()}</strong></div>
      <div class="guesses">${guesses
        .filter((w) => w.length === 5)
        .map((w, i) => hints(w, i, true))
        .join("")}</div>`;
  }
  if (k === "Breakfast") {
    return (
      '<div class="seatingPlan">' +
      tables[idx]
        .map(([link, group]: [string, string[]], i: number) => {
          const status = Array.isArray(record?.solved)
            ? record.solved.includes(i)
              ? "Seated"
              : "Missed"
            : levels[i];
          return `<div class="solved group${i}"><small>${status}</small>
        <strong>${link}</strong>${group.join(" · ")}</div>`;
        })
        .join("") +
      "</div>"
    );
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
  report?:typeof logEvent,
) {
  pauseRoom();
  logEvent=report;
  const storage =
    "trials2:" +
    (demo ? "practice" + i + d : "live:" + (leagueId || i) + ":" + d + ":");
  if (prefix !== storage) {
    mode = finished = "";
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
    opened: [],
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

      explain[mode] + "</details>" +
      button("start", notes(mode) ? "Resume" : "Start trial", "primary") +
      "</section>"
    );

  if (x.points != null)
    return (
      html +
      "<p>Result ready · " +
      x.points +
      "</p>" +
      button("retry", "Save result")
    );
  activeRoom=true;
  if(typeof document!=="undefined")tick();
  if (mode === "TraitorTile")
    html +=
      "<p>" +
      remaining(8 - x.guesses.length, "try") +
      " · One false colour per wrong guess.</p>" +
      '<div class="guesses">' +
      x.guesses.map((w: string, i: number) => hints(w, i)).join("") +
      "</div>" +
      '<form id="puzzle"><input aria-label="Your word" readonly inputmode="none" name="word" maxlength="5" autocomplete="off"><div aria-hidden="true" class="wordSlots"><i></i><i></i><i></i><i></i><i></i></div></form>' +
      '<div class="letterKeys">' +
      ["qwertyuiop", "asdfghjkl", "zxcvbnm"]
        .map(
          (row) =>
            "<div>" +
            [...row]
              .map((c) => {
                const used = x.guesses.some((w: string) => w.includes(c));
                return button("key" + c, c.toUpperCase(), used ? "tried" : "");
              })
              .join("") +
            "</div>",
        )
        .join("") +
      button("erase", "Delete") +
      button("submit", "Enter", "primary") +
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
  if (mode === "ChestHunt")
    html +=
      "<p>Find the Shield. Count steps up, down, left or right. One chest lies.</p>" +
      chests(x.opened);
  return (
    '<section class="panel trial trial' + mode + '">' + html + "</section>"
  );
}
const recordedStarts = new Set<string>();
export async function play(
  v: string,
  save: (g: string, date: string, points: number) => Promise<void>,
  started?: (game: string, date: string) => Promise<void>,
) {
  if (Object.hasOwn(labels, v)) {
    guide = false;
    finished = "";
    mode = v;
    if(!done.some(g=>g.game===v)){
      logEvent?.(v,"room");
      if(notes(v)&&notes(v).points==null)logEvent?.(v,"resume");
      if(!localStorage.getItem(lesson()))logEvent?.(v,"help");
    }
    return;
  }
  if (v === "back") {
    pauseRoom();
    finished = "";
    mode = "";
    return;
  }
  if (!mode) return;
  if (v === "help") {
    logEvent?.(mode,"help");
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
  if (mode === "TraitorTile" && (v.startsWith("key") || v === "erase")) {
    const input = document.querySelector<HTMLInputElement>("[name=word]")!;
    input.value =
      v === "erase"
        ? input.value.slice(0, -1)
        : (input.value + v.slice(3)).slice(0, 5);
    input.dispatchEvent(new Event("input", {bubbles:true}));
    return;
  }
  if (mode === "ChestHunt" && /^chest[0-9]+$/.test(v)) {
    const i = Number(v.slice(5));
    if (!cells.includes(i) || x.opened.includes(i) || x.points != null) return;
    x.opened.push(i);
    if (i === chestBoard(idx).shield) x.points = chestScore(x.opened.length);
  }
  if (v === "submit" && mode === "TraitorTile" && x.points == null) {
    let w = document
      .querySelector<HTMLInputElement>("[name=word]")!
      .value.trim()
      .toLowerCase();
    if (x.guesses.includes(w)) throw Error("Already guessed.");
    if (w.length !== 5) throw Error("Use five letters.");
    if (!real.has(w) && w !== words[idx]) throw Error("Not in the word list.");
    x.guesses.push(w);
    if (w === words[idx]) x.points = tileScore(x.guesses.length);
    else if (x.guesses.length === 8) x.points = 0;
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
  const startKey = prefix + mode;
  if (started && date >= "2027-01-01" && !recordedStarts.has(startKey) &&
      (x.guesses?.length || x.opened?.length || x.marks?.some(Boolean) || x.selected?.length)) {
    recordedStarts.add(startKey);
    void started(mode, date).catch(() => recordedStarts.delete(startKey));
  }
  if(x.points!=null){
    pauseRoom();
    x.seconds ??= Math.min(86400,Math.max(1,Math.round((x.elapsed||0)/1000)));
  }
  persist();
  if (x.points != null) {
    const k=mode, progress=x, d=date, storageKey=recordKey(k), records=times(k);
    const report=logEvent;
    const fields={seconds:progress.seconds,attempts:k==="TraitorTile"?progress.guesses.length:k==="ChestHunt"?progress.opened.length:k==="Spot"?Math.min(2,progress.errors+1):progress.errors,
      mask:(progress.solved||[]).reduce((n:number,i:number)=>n|(1<<i),0),
      cursed:k==="ChestHunt"&&progress.opened.includes(chestBoard(idx).curse)};
    await save(k, d, progress.points);
    report?.(k,"finish",fields);
    if(progress.points>0 && (k!=="Breakfast"||progress.solved.length===4) && d>="2027-01-01"){
      try{localStorage.setItem(storageKey,JSON.stringify({...records,[d]:fields.seconds}))}catch{}
    }
    finished = mode;
    mode = "";
  }
}
