import { trialNames, type Trial } from "./tutorials.ts";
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
import { exportCard, trials } from "./experience.ts";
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
let tutorialOpen = false;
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
const publicSite = "https://harrydbarnes.github.io/trust-no-one/";
export function dailyText(rows: any[], user: string, d: string) {
  const result = dailyResult(rows, user, d);
  return [
    `🏰 Daily Castle Trials · ${result.date}`,
    `${result.total}/40 · #${result.rank} today · ${result.streak}-day streak`,
    ...result.games.map(({ name, points }) =>
      `${name} · ${points ?? "–"}/10\n${squares(points)}`),
    "Reckon you can beat me?\n" + publicSite + "trials/",
  ].join("\n\n");
}
export function shareLines(
  rows: any[],
  user: string,
  d: string,
  emoji = false,
) {
  const result = dailyResult(rows, user, d);
  return [
    result.date,
    ...result.games.map(({name, points}) =>
      name + " · " + (emoji ? squares(points) + " " : "") + (points ?? "–") + "/10"),
    `${result.total}/40 · #${result.rank} today · ${result.streak} day streak`,
  ];
}

export function dailyResult(rows: any[], user: string, d: string) {
  const totals = new Map<string, number>();
  const mine = rows.filter((g) => g.date === d && g.id === user);
  for (const g of rows)
    if (g.date === d) totals.set(g.id, (totals.get(g.id) || 0) + g.points);
  const total = totals.get(user) || 0;
  const rank = 1 + [...totals.values()].filter((v) => v > total).length;
  return {
    date: new Date(d).toLocaleDateString("en-GB", {
      day: "numeric", month: "long", timeZone: "Europe/London",
    }),
    total, rank, completed: mine.length,
    streak: streak(d, rows.filter(g => g.id === user)).current,
    games: Object.keys(labels).map(key => ({
      key, name: labels[key], points: mine.find(g => g.game === key)?.points,
    })),
  };
}

export async function shareDailyCard(rows: any[], user: string, date: string) {
  const result = dailyResult(rows, user, date);
  await document.fonts.ready;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const ctx = canvas.getContext("2d")!;
  // Design coordinates are 432 square, exported at 2.5x.
  ctx.scale(2.5, 2.5);
  const background = ctx.createRadialGradient(216, 0, 0, 216, 0, 465);
  background.addColorStop(0, "#213f39");
  background.addColorStop(1, "#0a1c1a");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, 432, 432);
  ctx.strokeStyle = "#73806b";
  ctx.strokeRect(10, 10, 412, 412);
  const gold = "#e3c28a", cream = "#f5e9d3";
  const title = '"Bodoni Moda", Georgia, serif';
  function text(value: string, y: number, font: string, colour = cream, x = 216, align: CanvasTextAlign = "center") {
    ctx.font = font;
    ctx.textAlign = align;
    ctx.fillStyle = colour;
    ctx.fillText(value, x, y);
  }
  text("Trust No One", 40, "italic 600 17px " + title, gold);
  text("Daily Castle Trials", 75, "600 29px " + title);
  text(result.date, 97, "500 14px Figtree");
  text(String(result.total), 146, "600 48px " + title, gold, 222, "right");
  text("/40", 146, "600 25px " + title, gold, 224, "left");
  text(result.completed + " of 4 completed", 168, "600 14px Figtree");
  const colours: Record<string,string> = {
    "🟩": "#56b886", "🟨": "#f1c758", "⬛": "#050908", "⬜": "#f7f6ed",
  };
  result.games.forEach(({key, name, points}, i) => {
    const y = 198 + 42 * i;
    ctx.save();
    ctx.translate(28, y - 14);
    ctx.scale(28/48, 28/48);
    ctx.strokeStyle = gold;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.stroke(new Path2D(meta[key][2]));
    ctx.restore();
    text(name, y + 5, "650 16px Figtree", cream, 65, "left");
    [...squares(points)].forEach((square, j) => {
      const x = 235 + 22 * j;
      ctx.fillStyle = colours[square];
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x, y - 9, 18, 18, 3);
      else ctx.rect(x, y - 9, 18, 18);
      ctx.fill();
      if (square === "⬛") ctx.stroke();
    });
    text((points ?? "–") + "/10", y + 5, "650 16px Figtree", cream, 403, "right");
  });
  ctx.fillStyle = "#73806b";
  ctx.fillRect(30, 352, 372, 1);
  text(`#${result.rank} today    ✦    ${result.streak}-day streak`, 378, "650 16px Figtree", gold);
  text(publicSite, 404, "500 14px Figtree");
  return exportCard(canvas, "daily-trials", "Trust No One · Daily Castle Trials");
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
      "<strong>Completed · " +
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
  const records = keys.map(k => {
    const best = Math.min(...Object.values(times(k)).filter(n => n > 0));
    return isFinite(best) ? `<div class="row"><span>${labels[k]}</span><strong>${clockText(best)}</strong></div>` : "";
  }).join("");
  const stats = history.best || records ? `
    <details class="panel honours myTrials">
      <summary>My stats</summary>
      <div class="streak"><div><strong>${history.best}</strong>Best streak</div>
        <div><strong>${history.full}</strong>Full days</div></div>
      ${records ? `<h3>My fastest solves</h3>${records}<small>On this device only. Time never affects points.</small>` : ""}
    </details>` : "";
  const grid = keys.map(k => {
    const result = saved(k);
    const card = art(k) + "<strong>" + labels[k] + "</strong>";
    if (result) return `<details class="sealedTrial">
      <summary class="trialChoice">${card}<small>${result.points}/10 · Review</small></summary>
      ${comparison(k)}${answer(k)}
    </details>`;
    const state = notes(k);
    const caption = state ? (state.points != null ? "Save result" : "Resume · " + progress(k, state)) : "Play";
    return button(k, card + "<small>" + caption + "</small>", "trialChoice");
  }).join("");
  const stamp = new Date(date).toLocaleDateString("en-GB", {
    weekday: "long", day: "numeric", month: "short", timeZone: "Europe/London",
  });

  return recent + `
    <section class="trialHead">
      <div class="eyebrow">${stamp}${date < "2027-01-01" ? " · Practice only" : ""}</div>
      <h1>Daily Castle Trials</h1>
      <div class="trialSummary">
        <div>Completed<strong>${done.length} of 4</strong></div>
        <div><strong>${total}<small>/40</small></strong>${total === 40 ? "Perfect day ✦" : "Points"}</div>
        <div>Streak<strong>${history.current} ${history.current === 1 ? "day" : "days"}</strong></div>
      </div>
      <p>New trials in <span id="midnight"></span> · Midnight UK</p>
    </section>
    <div class="trialChoices">${grid}</div>
    ${done.length ? '<div class="dailyActions"><button data-act="dailyShare" class="primary">Share results</button> <button data-act="dailyCard">Share as image</button></div>' : ""}
    ${trials(rows, id, now, closed)}
    ${stats}`;

}
const labels: Record<string, string> = trialNames;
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

function tileBoard(guesses: string[]) {
  const slots = "<i></i>".repeat(5);
  const rows = Array.from({length: 8}, (_, i) => {
    if (i < guesses.length) return hints(guesses[i], i);
    if (i === guesses.length) return `<form id="puzzle">
      <input aria-label="Your word, guess ${i + 1} of 8" readonly inputmode="none" name="word" maxlength="5" autocomplete="off">
      <div aria-hidden="true" class="wordSlots">${slots}</div></form>`;
    return `<div class="emptyGuess" aria-hidden="true">${slots}</div>`;
  });
  return `<div class="guesses" tabindex="0" role="region" aria-label="Guesses">${rows.join("")}</div>`;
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
export function roomTutorial() {
  if (!mode || !tutorialOpen) return;
  const game = mode as Trial;
  const room = key();
  return {
    game,
    action: notes(mode) || localStorage.getItem(lesson()) ? "Resume" : "Start trial",
    finish() {
      if (room !== key() || !tutorialOpen) return;
      try { localStorage.setItem(lesson(), "yes"); } catch { /* Keep this room playable if storage is full. */ }
      tutorialOpen = false;
      activeRoom = true;
      if(typeof document !== "undefined") tick();
    },
  };
}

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
  let html = `<div class="trialBar"><h2>${labels[mode]}</h2>
    <button type="button" class="quiet" data-act="game:back" aria-label="Close ${labels[mode]} and return to Daily Castle Trials">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg>
    </button></div>`;
  if (x.points != null)
    return (
      html +
      "<p>Result ready · " +
      x.points +
      "</p>" +
      button("retry", "Save result")
    );
  activeRoom = !tutorialOpen;
  if(typeof document!=="undefined")tick();
  if (mode === "TraitorTile")
    html +=
      "<p>" +
      remaining(8 - x.guesses.length, "try") +
      " · One false colour per wrong guess.</p>" +
      tileBoard(x.guesses) +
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
    finished = "";
    mode = v;
    tutorialOpen = !localStorage.getItem(lesson());
    if(!done.some(g=>g.game===v)){
      logEvent?.(v,"room");
      if(notes(v)&&notes(v).points==null)logEvent?.(v,"resume");
      if(tutorialOpen)logEvent?.(v,"help");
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
    pauseRoom();
    tutorialOpen = true;
    return;
  }
  if (tutorialOpen) return;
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
