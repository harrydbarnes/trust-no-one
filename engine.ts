export const chips = [
  "Dagger",
  "Split Vote",
  "Clean Sweep",
  "Betrayal",
  "Poisoned Chalice",
];
export const twistList = [
  {
    key: "earlyExit",
    label: "Anyone removed early? (fake-out / twist)",
    short: "Early removal twist",
  },
  {
    key: "earlyReturn",
    label: "If yes, do they return later?",
    short: "Early exit returns",
  },
  {
    key: "secretPair",
    label: "Secret relationship revealed?",
    short: "Secret relationship",
  },
  {
    key: "plainSight",
    label: "Murder in plain sight?",
    short: "Murder in plain sight",
  },
  {
    key: "anyRecruit",
    label: "Any recruitment or seduction offered?",
    short: "Recruitment offered",
  },
  {
    key: "shieldBlock",
    label: "A Shield blocks a murder?",
    short: "Shield block",
  },
  {
    key: "secretTraitor",
    label: "Secret / hidden Traitor twist?",
    short: "Secret Traitor twist",
  },
] as const;
export type TwistKey = (typeof twistList)[number]["key"];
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
  earlyExit?: string;
  earlyReturn?: string;
  secretPair?: string;
  plainSight?: string;
  anyRecruit?: string;
  shieldBlock?: string;
  secretTraitor?: string;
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
  returned?: string[];
  earlyExit?: string;
  earlyReturn?: string;
  twists?: string[];
};
export type Episode = {
  id: string;
  date: string;
  final: boolean;
  closed: boolean;
  noBan?: boolean;
  lock?: any;
};
export const lock = (e: Episode) =>
  e.lock?.toMillis?.() ?? Date.parse(e.date + "T20:00Z");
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
const calendar = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/London",
});
export const day = (time: number) => calendar.format(time);
export const opening = "2027-01-01";
export function week(d: string) {
  let t = new Date(d);
  return new Date(+t - ((t.getUTCDay() + 6) % 7) * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function bestDays(days: Record<string, number>) {
  return Object.values(days)
    .sort((a, b) => b - a)
    .slice(0, 5)
    .reduce((a, b) => a + b, 0);
}
export function tally(
  ids: string[],
  episodes: Episode[],
  picks: Record<string, Record<string, PickRow>>,
  results: Record<string, Result>,
  games: any[],
  today: string,
) {
  const allIds = [
    ...new Set([
      ...ids,
      ...episodes.flatMap((e) => Object.keys(picks[e.id] || {})),
    ]),
  ];
  const scores = Object.fromEntries(
    allIds.map((id) => [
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
        lines: [] as { round: string; label: string; value: number }[],
        log: {} as Record<string, number>,
      },
    ]),
  );
  const weeks: Record<string, Record<string, number>> = {};
  const dailyTotals = new Map<string, Record<string, number>>();
  const final = episodes.find((e) => e.final);
  const currentWeek = week(today);
  for (const g of games) {
    let s = scores[g.id];
    if (!s || g.date > today) continue;
    if (g.date === today) s.daily += g.points;
    if (g.date < opening || (final && g.date > final.date)) continue;
    let w = week(g.date),
      row = (weeks[w] ??= Object.create(null));
    const id = w + ":" + g.id;
    const days = dailyTotals.get(id) || {};
    days[g.date] = (days[g.date] || 0) + g.points;
    dailyTotals.set(id, days);
    row[g.id] = bestDays(days);
    s.games += g.points;
    if (w === currentWeek) s.weekly = row[g.id];
  }
  for (let i of allIds) scores[i].total = 0;
  const seenTwists = new Set<string>();
  let legacyNoExit = false,
    legacyNoReturn = false;
  for (let e of episodes) {
    let r = results[e.id],
      ps = picks[e.id] || {};
    if (!r) continue;
    const epTwists = new Set<string>(r.twists || []);
    if (e.id === "1" && r.earlyExit === "Yes") epTwists.add("earlyExit");
    if (e.id === "1" && r.earlyExit === "Yes" && r.earlyReturn === "Yes")
      epTwists.add("earlyReturn");
    if (e.id === "1" && r.earlyExit === "No") legacyNoExit = true;
    if (e.id === "1" && r.earlyExit === "Yes" && r.earlyReturn === "No")
      legacyNoReturn = true;
    let active = allIds.filter((i) => ps[i]);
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
      let points = 0;
      const add = (label: string, value: number) => {
        points += value;
        s.lines.push({ round: e.id, label, value });
      };
      if (p.offer)
        add("Recruitment · " + p.offer, r.offer.includes(p.offer) ? 20 : -5);
      if (refund(p, r)) add(p.chip + " returned", 0);
      for (let k of ["ban", "kill"] as const) {
        const category = k === "ban" ? "Banishment" : "Murder";
        if (!r[k].length) {
          if (!(k === "ban" ? e.noBan : e.closed)) add(category + " void", 0);
          continue;
        }
        let dagger = p.chip === chips[0] && p.target === k,
          split = p.chip === chips[1] && p.target === k;
        if (hit(i, k)) {
          let rare = names(p, k).some(
            (x) =>
              r[k].includes(x) &&
              ((n) => n * 4 < active.length || (n === 1 && active.length > 2))(
                active.filter((j) => names(ps[j], k).includes(x)).length,
              ),
          );
          s.lone += +rare;
          let base = split ? 5 : 10;
          add(category + (split ? " · Split Vote" : ""), base);
          if (rare) add("Lone Wolf · " + category, 5);
          let multiplier = dagger ? 2 : p.chip === chips[2] && b && m ? 3 : 1;
          if (multiplier > 1)
            add(
              p.chip + " · " + category,
              (base + (rare ? 5 : 0)) * (multiplier - 1),
            );
        } else
          add(
            category + (dagger ? " · Dagger missed" : " missed"),
            dagger ? -5 : 0,
          );
      }
      if (
        !poison.length &&
        p.chip === chips[3] &&
        b &&
        active.includes(p.rival) &&
        !hit(p.rival, "ban")
      ) {
        add("Betrayal · from " + p.rival, 5);
        let other = scores[p.rival];
        other.lines.push({
          round: e.id,
          label: "Betrayal · to " + i,
          value: -5,
        });
        other.log[e.id] = (other.log[e.id] || 0) - 5;
      }
      if (e.final) {
        let stake = Math.min(Math.max(0, s.total), 30, p.stake);
        if (stake)
          add("All In · " + p.side, p.side === r.side ? stake : -stake);
        for (let name of p.last)
          add("Last Ones Standing · " + name, r.last.includes(name) ? 20 : -5);
      }
      if (poison.length && !poison.includes(i) && points > 0)
        add("Poisoned Chalice · episode cancelled", -points);
      s.log[e.id] = (s.log[e.id] || 0) + points;
    }
    for (let i of allIds) {
      let s = scores[i],
        p = picks["1"]?.[i];
      s.total += s.log[e.id] || 0;
      if (p) {
        let delta = 0;
        const award = (label: string, value: number) => {
          delta += value;
          s.lines.push({ round: "Series", label, value });
        };
        if (e.id === "1" && r.original.length) {
          let hits = p.original.filter((x) => r.original.includes(x)).length;
          award("Original Traitors · " + hits + " correct", 10 * hits);
          if (
            hits === r.original.length &&
            p.original.length === r.original.length
          )
            award("All original Traitors", 10);
          award("Original count", p.count === r.original.length ? 5 : 0);
        }
        for (const t of twistList) {
          const pick = p[t.key];
          if (!pick) continue;
          if (t.key === "earlyReturn" && p.earlyExit !== "Yes") continue;
          if (seenTwists.has(t.key)) continue;
          const earlyExitKnown =
            seenTwists.has("earlyExit") || epTwists.has("earlyExit");
          if (epTwists.has(t.key)) {
            const value = pick === "Yes" ? 5 : 0;
            delta += value;
            s.lines.push({ round: e.id, label: t.short, value });
          } else if (
            e.id === "1" &&
            ((t.key === "earlyExit" && r.earlyExit === "No") ||
              (t.key === "earlyReturn" &&
                r.earlyExit === "Yes" &&
                r.earlyReturn === "No"))
          ) {
            const value = pick === "No" ? 5 : 0;
            delta += value;
            s.lines.push({ round: e.id, label: t.short, value });
          } else if (e.final) {
            if (t.key === "earlyExit" && legacyNoExit) continue;
            if (t.key === "earlyReturn" && (legacyNoReturn || !earlyExitKnown))
              continue;
            const value = pick === "No" ? 5 : 0;
            delta += value;
            s.lines.push({ round: e.id, label: t.short, value });
          }
        }
        if (e.final) {
          const value = [20, 10][Math.abs(p.removed - r.removed)] || 0;
          delta += value;
          s.lines.push({ round: "Series", label: "Traitors removed", value });
        }
        s.pre += delta;
        s.total += delta;
      } else if (e.final) {
        // Late joiners: only the removed count is still unknown, at half value
        const first = episodes.map((a) => picks[a.id]?.[i]).find(Boolean);
        if (first?.removed != null) {
          const value = [10, 5][Math.abs(first.removed - r.removed)] || 0;
          s.pre += value;
          s.total += value;
          s.lines.push({ round: "Series", label: "Traitors removed", value });
        }
      }
      s.avg = s.n ? +(s.total / s.n).toFixed(1) : 0;
    }
    for (const k of epTwists) seenTwists.add(k);
  }
  return Object.fromEntries(ids.map((id) => [id, scores[id]]));
}
