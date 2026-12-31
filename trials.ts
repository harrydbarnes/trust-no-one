type Clue = { a: number; b: number; kind: number };
const flags = (mask: number, i: number) => !!(mask & (1 << i));
export function seats(mask: number) {
  return [0, 1, 2, 3, 4].filter((i) => flags(mask, i));
}
export function truthful(c: Clue, mask: number) {
  const a = flags(mask, c.a),
    b = flags(mask, c.b);
  return [a, !a, a === b, a !== b, !a && !b, a || b, !a || b][c.kind];
}
export function conflict(clues: Clue[], mask: number) {
  return clues.findIndex((c, i) => truthful(c, mask) === flags(mask, i));
}
export function candidates(n: number) {
  return Array.from({ length: 32 }, (_, k) => k).filter(
    (m) => seats(m).length === n,
  );
}
export function statement(c: Clue, names: string[]) {
  const a = names[c.a],
    b = names[c.b];
  return [
    a + " is a Traitor.",
    a + " is Faithful.",
    a + " and " + b + " are on the same side.",
    "Exactly one of " + a + " and " + b + " is a Traitor.",
    "Neither " + a + " nor " + b + " is a Traitor.",
    "At least one of " + a + " and " + b + " is a Traitor.",
    "If " + a + " is a Traitor, so is " + b + ".",
  ][c.kind];
}
// Choose a balanced target, then test the whole set of possible accusations.
export function mystery(seed: number) {
  const count = seed % 3 === 2 ? 2 : 1,
    options = candidates(count);
  let n = seed + 1127;
  const rand = (m: number) =>
    Math.floor(
      ((n = (Math.imul(n, 1664525) + 1013904223) >>> 0) / 4294967296) * m,
    );
  const first = +"4031223140320141204312430342013241014032"[
    seed - Math.floor((seed + 1) / 3)
  ];
  const answer =
    count === 1 ? 1 << first : options[(Math.floor(seed / 3) * 7 + 3) % 10];
  for (let t = 0; t < 5000; t++) {
    const clues: Clue[] = [];
    for (let i = 0; i < 5; i++) {
      const pool: Clue[] = [];
      for (let a = 0; a < 5; a++)
        for (let b = 0; b < 5; b++) {
          if (a === i || b === i || a === b) continue;
          for (let kind = 0; kind < (count === 2 ? 7 : 5); kind++) {
            if (
              kind < 2 &&
              b !== [0, 1, 2, 3, 4].find((k) => k !== i && k !== a)
            )
              continue;
            if (kind >= 2 && kind !== 6 && a > b) continue;
            const c = { a, b, kind };
            if (
              truthful(c, answer) !== flags(answer, i) &&
              !clues.some((q) => q.kind === kind && q.a === a && q.b === b)
            )
              pool.push(c);
          }
        }
      clues.push(pool[rand(pool.length)]);
    }
    if (
      new Set(clues.map((c) => c.kind)).size < 3 ||
      clues.filter((c) => c.kind >= 2).length < 3
    )
      continue;
    if (options.filter((m) => conflict(clues, m) < 0).length === 1)
      return { answer, count, clues };
  }
  throw Error("No unique council puzzle");
}
export const tileScore = (turn: number) =>
  [0, 10, 10, 10, 9, 8, 6, 4, 3][turn] || 0;
export const tableScore = (groups: number, errors: number) =>
  groups * 2 + (groups === 4 ? Math.max(0, 2 - errors) : 0);

export const chestScore = (n: number) => [0, 10, 10, 9, 8, 7, 6, 5, 4][n] ?? 3;

function seedOf(key: string) {
  let n = 2166136261;
  for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
  return (n ^ (n >>> 16)) >>> 0;
}

// Reserve exact matches before allocating repeated letters.
export function truth(answer: string, guess: string): number[] {
  const pool = [...answer];
  const marks = [...guess].map((c, i) => {
    if (pool[i] !== c) return 0;
    pool[i] = "";
    return 2;
  });
  return marks.map((mark, i) => {
    const j = pool.indexOf(guess[i]);
    if (mark || j < 0) return mark;
    pool[j] = "";
    return 1;
  });
}
export function tileRow(
  answer: string,
  guess: string,
  date: string,
  row: number,
) {
  const actual = truth(answer, guess);
  const shown = actual.slice();
  const seed = seedOf(date + ":" + row + ":" + guess);
  const lie = guess === answer ? -1 : seed % 5;
  if (lie >= 0) {
    shown[lie] = (actual[lie] + 1 + ((seed >>> 12) % 2)) % 3;
    if (!shown.some((m) => m !== 2)) shown[lie] = 1 - actual[lie];
  }
  return { actual, shown, lie };
}

export const cells = Array.from({ length: 25 }, (_, i) => i);
export const steps = (a: number, b: number) =>
  Math.abs((a % 5) - (b % 5)) + Math.abs(Math.floor(a / 5) - Math.floor(b / 5));

// Ignore the proposed Shield square and require exactly one false reading elsewhere.
export function possibleShields(readings: number[]) {
  return cells.filter(
    (s) =>
      cells.filter((i) => i !== s && readings[i] !== steps(i, s)).length === 1,
  );
}

export function chestBoard(index: number) {
  // Shuffle each run of 25 so that no square is favoured across the season.
  const block = Math.floor(index / cells.length);
  const order = [...cells].sort(
    (a, b) =>
      seedOf("shield:" + block + ":" + a) -
        seedOf("shield:" + block + ":" + b) || a - b,
  );
  const shield = order[index % cells.length];
  for (let attempt = 0; attempt < 100; attempt++) {
    const seed = seedOf("curse:" + index + ":" + attempt);
    const offset = (seedOf("offset:" + shield) + block) % 24;
    const curse = (shield + 1 + offset) % 25;
    const readings = cells.map((i) => steps(i, shield));
    const distance = readings[curse];
    const alternatives = Array.from(
      new Set(cells.map((i) => steps(i, curse))),
    ).filter((d) => d > 0 && d !== distance && Math.abs(d - distance) <= 2);
    readings[curse] = alternatives[(seed >>> 12) % alternatives.length];
    if (possibleShields(readings).length === 1)
      return { shield, curse, readings };
  }
  throw Error("No unique chest board");
}
