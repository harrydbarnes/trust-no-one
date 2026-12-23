import data from "./puzzles.json" with { type: "json" };
const [words, tables, pots] = JSON.parse(atob(data));
const suspects = ["Agnes", "Bram", "Cora", "Dev", "Elin"];
export function mystery(seed: number) {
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
  return tables[idx]
    .flatMap((g: any) => g[1])
    .sort((a: string, b: string) => a.slice(1).localeCompare(b.slice(1)));
}
export function games(d: string, i: string, rows: any[], demo: boolean) {
  if (date !== d || id !== i) mode = "";
  date = d;
  id = i;
  practice = demo;
  prefix = (demo ? "practice" : "live") + i + d;
  idx = (((Date.parse(d) / 86400000) % 30) + 30) % 30;
  done = rows.filter((g) => g.id === i && g.date === d);
  let top =
    "<h2>Daily games</h2><p>New at midnight UK · " +
    d +
    "<br>Weekly leaders share the honour and each earn 10 league points.</p>";
  if (!mode || done.some((g) => g.game === mode))
    return (
      top +
      '<div class="grid">' +
      Object.keys(labels)
        .map((k) => {
          let saved = done.find((g) => g.game === k);
          return (
            '<div class="panel"><h3>' +
            labels[k] +
            "</h3>" +
            (saved
              ? "Sealed · " + saved.points + " / 10"
              : button(k, "Play →")) +
            "</div>"
          );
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
  let html = button("back", "‹ All games") + "<h2>" + labels[mode] + "</h2>";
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
      " tries left. Green means correct, gold means misplaced.</p>" +
      x.guesses.map(hints).join("") +
      field(5);
  if (mode === "Spot")
    html +=
      "<p>Exactly one liar. Everyone else tells the truth. Choose the liar. " +
      (2 - x.errors) +
      " attempts left.</p>" +
      mystery(idx)
        .clues.map(
          ({ other, accuse }, j) =>
            '<div class="line">' +
            button("suspect" + j, suspects[j]) +
            " “" +
            suspects[other] +
            " is " +
            (accuse ? "a Traitor" : "Faithful") +
            ".”</div>",
        )
        .join("");
  if (mode === "Tables")
    html +=
      "<p>Choose four related words. " +
      (4 - x.errors) +
      " mistakes left.</p>" +
      x.solved
        .map(
          (k: number) =>
            "<p>" +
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
            : button("tile" + j, w, x.selected.includes(w) ? "active" : ""),
        )
        .join("") +
      "</div><br>" +
      button("group", "Seat these four", "primary");
  if (mode === "Cauldron")
    html +=
      "<p>Four or more letters, repeats allowed. Include the centre letter. One point per word, up to 10.</p><h2>" +
      pots[idx][0].slice(1, 4) +
      ' <span class="badge">' +
      pots[idx][0][0] +
      "</span> " +
      pots[idx][0].slice(4) +
      "</h2>" +
      field(24) +
      "<p>" +
      x.guesses.join(" · ") +
      "</p>" +
      button("finish", "Bank " + x.guesses.length + " points");
  return '<section class="panel">' + html + "</section>";
}
export async function play(
  v: string,
  save: (g: string, date: string, points: number) => Promise<void>,
) {
  if (v in labels) {
    mode = v;
    return;
  }
  if (v === "back") {
    mode = "";
    return;
  }
  if (!mode) return;
  if (v === "submit") {
    let w = document
      .querySelector<HTMLInputElement>("[name=word]")!
      .value.toLowerCase();
    if (x.guesses.includes(w)) throw Error("Already guessed.");
    if (mode === "Cipher") {
      if (w.length !== 5) throw Error("Use five letters.");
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
  if (v === "finish" && confirm("Finish today’s Cauldron?"))
    x.points = x.guesses.length;
  if (v.startsWith("suspect")) {
    if (+v.slice(7) === mystery(idx).liar) x.points = x.errors ? 5 : 10;
    else if (++x.errors === 2) x.points = 0;
  }
  if (v.startsWith("tile")) {
    let w = tiles()[+v.slice(4)];
    if (x.selected.includes(w))
      x.selected = x.selected.filter((a: string) => a !== w);
    else if (x.selected.length < 4) x.selected.push(w);
  }
  if (v === "group") {
    if (x.selected.length !== 4) throw Error("Pick four words.");
    let k = tables[idx].findIndex((g: any) =>
      x.selected.every((w: string) => g[1].includes(w)),
    );
    if (k >= 0) x.solved.push(k);
    else x.errors++;
    x.selected = [];
    if (x.errors === 4) x.points = 0;
    if (x.solved.length === 4) x.points = 10 - 2 * x.errors;
  }
  persist();
  if (x.points != null) {
    await save(mode, date, x.points);
    mode = "";
  }
}
