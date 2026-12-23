export const chips = [
  "Dagger",
  "Split Vote",
  "Clean Sweep",
  "Betrayal",
  "Poisoned Chalice",
];
export type PickRow = {
  ban: string;
  kill: string;
  extra: string;
  target: string;
  chip: string;
  rival: string;
  offer: string;
  original: string[];
  count: number;
  removed: number;
  side: string;
  stake: number;
  last: string[];
};
export type Result = {
  ban: string[];
  kill: string[];
  offer: string[];
  original: string[];
  removed: number;
  side: string;
  last: string[];
  departed: string[];
};
export type Episode = {
  id: string;
  date: string;
  final: boolean;
  closed: boolean;
  lock?: any;
};
export const lock = (e: Episode) => Date.parse(e.date + "T20:00Z");
export const key = (e: Episode, c: string) =>
  (c === chips[4] ? "S" : +e.id <= 5 ? "A" : "B") + chips.indexOf(c);
export const names = (p: PickRow, k: string) =>
  [
    k === "ban" ? p.ban : p.kill,
    ...(p.chip === chips[1] && p.target === k ? [p.extra] : []),
  ].filter(Boolean);
export function refund(p: PickRow, r: Result) {
  if (!p.chip || !r) return false;
  if (p.chip === chips[4]) return !r.ban.length && !r.kill.length;
  if (p.chip === chips[2]) return !r.ban.length || !r.kill.length;
  return !(p.chip === chips[3] || p.target === "ban" ? r.ban : r.kill).length;
}
export const day = (time: number) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/London" }).format(time);
export function week(d: string) {
  let t = new Date(d);
  return new Date(+t - ((t.getUTCDay() + 6) % 7) * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function tally(
  ids: string[],
  episodes: Episode[],
  picks: Record<string, Record<string, PickRow>>,
  results: Record<string, Result>,
  games: any[],
  today: string,
) {
  const scores = Object.fromEntries(
    ids.map((id) => [
      id,
      {
        total: 0,
        pre: 0,
        ban: 0,
        kill: 0,
        lone: 0,
        miss: 0,
        run: 0,
        n: 0,
        avg: 0,
        games: 0,
        daily: 0,
        weekly: 0,
        bonus: 0,
        log: {} as Record<string, number>,
      },
    ]),
  );
  const weeks: Record<string, Record<string, number>> = {};
  for (const g of games) {
    let s = scores[g.id];
    if (!s || g.date > today) continue;
    let w = week(g.date),
      row = (weeks[w] ??= {});
    row[g.id] = (row[g.id] || 0) + g.points;
    s.games += g.points;
    if (g.date === today) s.daily += g.points;
    if (w === week(today)) s.weekly += g.points;
  }
  for (let [w, row] of Object.entries(weeks))
    if (w < week(today))
      for (let i in row)
        if (row[i] === Math.max(...Object.values(row))) scores[i].bonus += 10;
  for (let i of ids) scores[i].total = scores[i].bonus;
  for (let e of episodes) {
    let r = results[e.id],
      ps = picks[e.id] || {};
    if (!r) continue;
    let active = ids.filter((i) => ps[i]);
    const hit = (i: string, k: "ban" | "kill") =>
      names(ps[i], k).some((x) => r[k].includes(x));
    let poison = active.filter(
      (i) => ps[i].chip === chips[4] && (hit(i, "ban") || hit(i, "kill")),
    );
    for (let i of active) {
      let p = ps[i],
        s = scores[i],
        b = hit(i, "ban"),
        m = hit(i, "kill");
      s.n++;
      s.ban += +b;
      s.kill += +m;
      if (b || m) s.run = 0;
      else if (r.ban.length || r.kill.length)
        s.miss = Math.max(s.miss, ++s.run);
      let points = r.offer.includes(p.offer) ? 20 : 0;
      for (let k of ["ban", "kill"] as const) {
        if (!r[k].length) continue;
        let dagger = p.chip === chips[0] && p.target === k,
          split = p.chip === chips[1] && p.target === k;
        if (hit(i, k)) {
          let rare = names(p, k).some(
            (x) =>
              r[k].includes(x) &&
              active.filter((j) => names(ps[j], k).includes(x)).length * 4 <
                active.length,
          );
          s.lone += +rare;
          points +=
            ((split ? 5 : 10) + (rare ? 5 : 0)) *
            (dagger ? 2 : p.chip === chips[2] && b && m ? 3 : 1);
        } else if (dagger) points -= 10;
      }
      if (
        !poison.length &&
        p.chip === chips[3] &&
        b &&
        active.includes(p.rival) &&
        !hit(p.rival, "ban")
      ) {
        points += 5;
        let other = scores[p.rival];
        other.log[e.id] = (other.log[e.id] || 0) - 5;
      }
      if (e.final) {
        let stake = Math.min(Math.max(0, s.total), 30, p.stake);
        points +=
          (p.side === r.side ? stake : -stake) +
          p.last.reduce((n, x) => n + (r.last.includes(x) ? 20 : -5), 0);
      }
      if (poison.length && !poison.includes(i)) points = 0;
      s.log[e.id] = (s.log[e.id] || 0) + points;
    }
    for (let i of ids) {
      let s = scores[i],
        p = picks["1"]?.[i];
      s.total += s.log[e.id] || 0;
      if (p) {
        let delta = 0;
        if (e.id === "1" && r.original.length) {
          let hits = p.original.filter((x) => r.original.includes(x)).length;
          delta =
            30 * hits +
            (hits === r.original.length ? 30 : 0) +
            (p.count === r.original.length ? 15 : 0);
        }
        if (e.final) delta += [40, 20][Math.abs(p.removed - r.removed)] || 0;
        s.pre += delta;
        s.total += delta;
      }
      s.avg = s.n ? +(s.total / s.n).toFixed(1) : 0;
    }
  }
  return scores;
}
