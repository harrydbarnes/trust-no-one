import {
  cells,
  steps,
  chestBoard,
  chestScore,
  tileRow,
  tileScore,
  truth,
} from "../trials.ts";
import data from "../puzzles.json" with { type: "json" };
import dictionary from "../words5.json" with { type: "json" };
const [answers] = JSON.parse(atob(data));
const pool = [...new Set([...dictionary.split(" "), ...answers])];
function solve(answer, day) {
  const date = new Date(Date.UTC(2026, 11, 23 + day))
    .toISOString()
    .slice(0, 10);
  let options = pool;
  for (let row = 0; row < 8; row++) {
    const frequencies = new Map();
    for (const word of options)
      for (const c of new Set(word))
        frequencies.set(c, (frequencies.get(c) || 0) + 1);
    let best = -1,
      guess = "";
    for (const word of options) {
      let value = 0;
      for (const c of new Set(word)) value += frequencies.get(c);
      if (value > best) {
        best = value;
        guess = word;
      }
    }
    if (guess === answer) return row + 1;
    const { shown } = tileRow(answer, guess, date, row);
    options = options.filter(
      (w) =>
        w !== guess &&
        truth(w, guess).filter((m, i) => m !== shown[i]).length === 1,
    );
  }
  return 0;
}
let state = 20270101;
const choose = (list) =>
  list[
    Math.floor(
      ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296) *
        list.length,
    )
  ];
function hunt(board, smart) {
  const opened = [];
  while (opened.length < 25) {
    let options = cells.filter((i) => !opened.includes(i));
    if (smart) {
      // Prefer positions matching every reading. Allow one lie when they conflict.
      const errors = options.map(
        (i) => opened.filter((j) => steps(i, j) !== board.readings[j]).length,
      );
      const min = Math.min(...errors);
      options = options.filter((_, i) => errors[i] === min);
    }
    const next = choose(options);
    opened.push(next);
    if (next === board.shield) return opened.length;
  }
}
function report(turns, score) {
  const average = (f) => turns.reduce((sum, n) => sum + f(n), 0) / turns.length;
  console.log({
    runs: turns.length,
    solved: turns.filter(Boolean).length,
    meanTurns: average((n) => n) / average((n) => Number(n > 0)),
    meanScore: average(score),
    perfect: average((n) => Number(score(n) === 10)),
    distribution: turns.reduce((o, n) => {
      o[n] = (o[n] || 0) + 1;
      return o;
    }, {}),
  });
}
console.log("Tile", pool.length);
report(answers.map(solve), tileScore);
const chestBoardCached = answers.map((_, i) => chestBoard(i));
for (const smart of [true, false]) {
  console.log(smart ? "Clue matching" : "Random");
  report(
    Array.from({ length: 60000 }, (_, i) =>
      hunt(chestBoardCached[i % 60], smart),
    ),
    chestScore,
  );
}
