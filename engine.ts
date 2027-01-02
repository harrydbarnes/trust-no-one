export const chips = [
  "Dagger",
  "Split Vote",
  "Clean Sweep",
  "Betrayal",
  "Poisoned Chalice",
];
export const earlyRemovalOptions = [
  { value: "None", label: "Nobody removed early" },
  { value: "Returns", label: "Removed and returns later" },
  { value: "No return", label: "Removed and doesn’t return" },
] as const;
export const twistList = [
  {
    key: "earlyRemoval",
    label: "Will someone “leave” early outside of banishment or murder?",
    short: "Early removal twist",
    threeWay: true,
  },
  {
    key: "secretPair",
    label: "Will a secret relationship between two or more cast members be revealed?",
    short: "Secret relationship",
  },
  {
    key: "plainSight",
    label: "Will there be a murder in plain sight?",
    short: "Murder in plain sight",
  },
  {
    key: "anyRecruit",
    label: "Will the Traitors offer a recruitment or ultimatum?",
    short: "Recruitment offered",
  },
  {
    key: "shieldBlock",
    label: "Will a Shield block a murder?",
    short: "Shield block",
  },
  {
    key: "secretTraitor",
    label: "Will there be a secret or hidden Traitor twist?",
    short: "Secret Traitor twist",
  },
] as const;
export type TwistKey = (typeof twistList)[number]["key"];
export const SHIELD_KEY = "S5";
export type PickRow = {
  ban: string;
  kill: string;
  extra: string;
  target: string;
  chip: string;
  rival: string;
  personalShield?: boolean;
  offer: string;
  shield?: string;
  original: string[];
  count: number;
  removed: number;
  side: string;
  stake: number;
  last: string[];
  earlyRemoval?: string;
  secretPair?: string;
  plainSight?: string;
  anyRecruit?: string;
  shieldBlock?: string;
  secretTraitor?: string;
  dice?: number[];
  catchUp?: boolean;
};
export type TallyOptions = {
  includeCatchUp?: boolean;
  approvals?: Record<string, Record<string, boolean>>;
};
export type ScoreLine = {
  round: string;
  label: string;
  value: number;
  catchUp?: boolean;
  approved?: boolean;
};
export function resolveOriginalTraitors(
  p: PickRow | undefined,
  seatOrder: string[] = [],
): { names: string[]; fromDice: boolean } {
  if (!p) return { names: [], fromDice: false };
  if (p.original?.length) return { names: p.original, fromDice: false };
  const dice = (p.dice || []).filter(
    (n) => Number.isInteger(n) && n >= 1 && n <= 30,
  );
  if (!dice.length || !seatOrder.length) return { names: [], fromDice: false };
  const target = Math.min(
    seatOrder.length,
    Math.max(1, p.count || dice.length),
    dice.length,
  );
  const picked: string[] = [];
  const used = new Set<number>();
  for (const seat of dice) {
    if (picked.length >= target) break;
    let idx = (seat - 1) % seatOrder.length;
    while (used.has(idx) && used.size < seatOrder.length) {
      idx = (idx + 1) % seatOrder.length;
    }
    used.add(idx);
    picked.push(seatOrder[idx]);
  }
  return { names: picked, fromDice: true };
}
export function assignCastSeats(
  names: string[],
  existingSeats: string[] = [],
  rand: (max: number) => number = (max) => {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      return buf[0] % max;
    }
    return Math.floor(Math.random() * max);
  },
): string[] {
  const unique = [...new Set(names.filter(Boolean))];
  if (!unique.length) return [];
  if (!existingSeats.length) {
    const out = [...unique];
    for (let i = out.length - 1; i > 0; i--) {
      const j = rand(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }
  const kept = existingSeats.filter((n) => unique.includes(n));
  const added = unique.filter((n) => !kept.includes(n));
  for (let i = added.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [added[i], added[j]] = [added[j], added[i]];
  }
  return [...kept, ...added];
}
export type Result = {
  ban: string[];
  kill: string[];
  offer: string[];
  shield?: string[];
  original: string[];
  removed: number;
  side: string;
  last: string[];
  departed: string[];
  returned?: string[];
  twists?: string[];
};
export type Episode = {
  id: string;
  date: string;
  final: boolean;
  closed: boolean;
  noBan?: boolean;
  banPool?: string[];
  killPool?: string[];
  finalWeek?: boolean;
  lock?: any;
  note?: string;
};
export function isFinalWeek(ep: Episode, episodes: Episode[]): boolean {
  if (ep.final || ep.finalWeek) return true;
  const finalEp = episodes.find((e) => e.final);
  if (!finalEp || !ep.date || !finalEp.date) return false;
  return week(ep.date) === week(finalEp.date);
}
export function catchUpCutoff(ep: Episode, episodes: Episode[]): number | null {
  if (isFinalWeek(ep, episodes)) return null;
  const nextEp = episodes.find((e) => +e.id === +ep.id + 1);
  if (!nextEp || nextEp.final) return null;
  return lock(nextEp) - 3600000;
}
export function canCatchUp(
  ep: Episode,
  episodes: Episode[],
  nowMs: number,
  enabled = true,
): boolean {
  if (!enabled || lock(ep) > nowMs) return false;
  const cutoff = catchUpCutoff(ep, episodes);
  return cutoff !== null && nowMs < cutoff;
}
export const DEFAULT_CHIP_REFRESH_EPS = [6];
export function normalizeChipRefreshEps(input?: unknown): number[] {
  if (!Array.isArray(input)) return [...DEFAULT_CHIP_REFRESH_EPS];
  const valid = input
    .map((v) => Number(v))
    .filter((n) => Number.isInteger(n) && n >= 2 && n <= 30);
  return [...new Set(valid)].sort((a, b) => a - b).slice(0, 4);
}
export function chipRoundIndex(
  epId: string | number,
  refreshEps: number[] = DEFAULT_CHIP_REFRESH_EPS,
): number {
  const n = +epId;
  const eps = normalizeChipRefreshEps(refreshEps);
  let idx = 0;
  for (const r of eps) if (n >= r) idx++;
  return Math.min(4, idx);
}
export const chipRoundPrefix = (
  epId: string | number,
  refreshEps: number[] = DEFAULT_CHIP_REFRESH_EPS,
) => ["A", "B", "C", "D", "E"][chipRoundIndex(epId, refreshEps)];
export const chipRoundLabel = (
  epId: string | number,
  refreshEps: number[] = DEFAULT_CHIP_REFRESH_EPS,
) => ["Round I", "Round II", "Round III", "Round IV", "Round V"][
  chipRoundIndex(epId, refreshEps)
];
export function formatRefreshEps(
  refreshEps: number[] = DEFAULT_CHIP_REFRESH_EPS,
): string {
  const eps = normalizeChipRefreshEps(refreshEps);
  if (!eps.length) return "";
  if (eps.length === 1) return "episode " + eps[0];
  return (
    "episodes " + eps.slice(0, -1).join(", ") + " and " + eps[eps.length - 1]
  );
}
export const lock = (e: Episode) =>
  typeof e.lock === "number"
    ? e.lock
    : (e.lock?.toMillis?.() ?? Date.parse(e.date + "T20:00Z"));
const ukPartsFmt = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
export function ukDateTimeToMillis(date: string, hhmm = "20:00"): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(hhmm || "20:00");
  if (!m || !t) return Date.parse(date + "T20:00Z");
  const guess = Date.UTC(+m[1], +m[2] - 1, +m[3], +t[1], +t[2]);
  const read = (ms: number) => {
    const out: Record<string, number> = {};
    for (const p of ukPartsFmt.formatToParts(ms)) {
      if (p.type !== "literal") out[p.type] = +p.value;
    }
    return Date.UTC(out.year, out.month - 1, out.day, out.hour % 24, out.minute);
  };
  const first = guess - (read(guess) - guess);
  return first - (read(first) - guess);
}
export function millisToUkTime(ms: number): string {
  const out: Record<string, string> = {};
  for (const p of ukPartsFmt.formatToParts(ms)) {
    if (p.type !== "literal") out[p.type] = p.value;
  }
  const hh = out.hour === "24" ? "00" : out.hour || "20";
  return `${hh}:${out.minute || "00"}`;
}
export const key = (
  e: Episode,
  c: string,
  refreshEps: number[] = DEFAULT_CHIP_REFRESH_EPS,
) =>
  (c === chips[4] ? "S" : chipRoundPrefix(e.id, refreshEps)) + chips.indexOf(c);
export const names = (p: PickRow, k: string) =>
  [
    k === "ban" ? p.ban : p.kill,
    ...(p.chip === chips[1] && p.target === k ? [p.extra] : []),
  ].filter(Boolean);
export function refund(
  p: PickRow,
  r?: Result,
  e?: Episode,
  activeIds?: string[],
) {
  if (!p.chip) return false;
  if (e?.final) return true;
  if (!r) return false;
  if ((p.chip === chips[3] || p.chip === chips[4]) &&
      activeIds && p.rival && !activeIds.includes(p.rival)) return true;
  if (p.chip === chips[4]) return !r.ban.length && !r.kill.length;
  if (p.chip === chips[2]) return !r.ban.length || !r.kill.length;
  return !(p.chip === chips[3] || p.target === "ban" ? r.ban : r.kill).length;
}
export function refundShield(p?: PickRow, r?: Result, e?: Episode) {
  if (!p?.personalShield) return false;
  if (e?.final) return true;
  if (!r) return false;
  return !r.ban.length && !r.kill.length;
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
  seatOrder: string[] = [],
  opts: TallyOptions = {},
) {
  const includeCatchUp = !!opts.includeCatchUp;
  const approvals = opts.approvals || {};
  const isApproved = (epId: string, pid: string) =>
    !!picks[epId]?.[pid]?.catchUp && !!approvals[epId]?.[pid];
  const isCounted = (epId: string, pid: string) => {
    const pick = picks[epId]?.[pid];
    if (!pick) return false;
    return !pick.catchUp || isApproved(epId, pid) || includeCatchUp;
  };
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
        formPts: 0,
        formAvg: 0,
        games: 0,
        gamesRaw: 0,
        daily: 0,
        weekly: 0,
        bonus: 0,
        catchUpPts: 0,
        catchUpApprovedPts: 0,
        catchUpEps: [] as string[],
        catchUpApprovedEps: [] as string[],
        lines: [] as ScoreLine[],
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
    s.gamesRaw += g.points;
    if (w === currentWeek) s.weekly = row[g.id];
  }
  for (const row of Object.values(weeks)) {
    for (const [id, pts] of Object.entries(row)) {
      if (scores[id]) scores[id].games += pts;
    }
  }
  for (let i of allIds) scores[i].total = 0;
  const seenTwists = new Set<string>();
  for (let e of episodes) {
    let r = results[e.id],
      ps = picks[e.id] || {};
    if (!r) continue;
    const epTwists = new Set<string>(r.twists || []);
    let active = allIds.filter((i) => isCounted(e.id, i));
    const lineMeta = (i: string): { catchUp?: boolean; approved?: boolean } =>
      ps[i]?.catchUp
        ? { catchUp: true, ...(isApproved(e.id, i) ? { approved: true } : {}) }
        : {};
    const calls = (i: string, k: "ban" | "kill") => e.final ? [ps[i][k]] : names(ps[i], k);
    const hit = (i: string, k: "ban" | "kill") =>
      calls(i, k).some((x) => r[k].includes(x));
    const noDepartures = !r.ban.length && !r.kill.length;
    const epOrd: Record<string, number> = {};
    const epFinalExtra: Record<string, number> = {};
    for (let i of active) {
      let p = ps[i],
        s = scores[i],
        b = hit(i, "ban"),
        m = hit(i, "kill"),
        meta = lineMeta(i);
      s.n++;
      s.ban += +b;
      s.kill += +m;
      if (b || m) s.run = 0;
      else if (r.ban.length || r.kill.length)
        s.miss = Math.max(s.miss, ++s.run);
      let ordPoints = 0;
      let finalExtra = 0;
      const addOrd = (label: string, value: number) => {
        ordPoints += value;
        s.lines.push({ round: e.id, label, value, ...meta });
      };
      const addFinal = (label: string, value: number) => {
        finalExtra += value;
        s.lines.push({ round: e.id, label, value, ...meta });
      };
      if (p.offer) {
        if (!r.offer.length) addOrd("Recruitment · void", 0);
        else
          addOrd(
            "Recruitment · " + p.offer,
            r.offer.includes(p.offer) ? 20 : -5,
          );
      }
      if (p.shield && e.id !== "1" && !e.final) {
        const won = r.shield || [];
        addOrd(
          won.length ? "Shield · " + p.shield : "Shield · none won",
          won.includes(p.shield) ? 5 : 0,
        );
      }
      if (!e.final && refund(p, r, e, Object.keys(ps)))
        addOrd(p.chip + " returned", 0);
      if (!e.final && refundShield(p, r, e))
        addOrd("Safe Passage returned", 0);
      let bmPoints = 0;
      for (let k of ["ban", "kill"] as const) {
        const category = k === "ban" ? "Banishment" : "Murder";
        if (!r[k].length) {
          if (!(k === "ban" ? e.noBan : e.closed))
            addOrd(category + " void", 0);
          continue;
        }
        let dagger = !e.final && p.chip === chips[0] && p.target === k,
          split = !e.final && p.chip === chips[1] && p.target === k;
        if (hit(i, k)) {
          let rare = calls(i, k).some(
            (x) =>
              r[k].includes(x) &&
              ((n) => n * 4 < active.length || (n === 1 && active.length > 2))(
                active.filter((j) => calls(j, k).includes(x)).length,
              ),
          );
          s.lone += +rare;
          let base = split ? 7 : 10;
          addOrd(category + (split ? " · Split Vote" : ""), base);
          bmPoints += base;
          if (rare) {
            addOrd("Lone Wolf · " + category, 5);
            bmPoints += 5;
          }
          if (dagger) {
            const bonus = base + (rare ? 5 : 0);
            addOrd(p.chip + " · " + category, bonus);
            bmPoints += bonus;
          }
        } else
          addOrd(
            category + (dagger ? " · Dagger missed" : " missed"),
            dagger ? -5 : 0,
          );
      }
      if (!e.final && p.chip === chips[2] && b && m) {
        addOrd("Clean Sweep · bonus", 20);
        bmPoints += 20;
      }
      if (e.final) {
        let stake = Math.min(Math.max(0, s.total), 15, p.stake);
        if (stake)
          addFinal("All In · " + p.side, p.side === r.side ? stake : -stake);
        for (let name of p.last)
          addFinal(
            "Last Ones Standing · " + name,
            r.last.includes(name) ? 10 : -5,
          );
      }
      epOrd[i] = ordPoints;
      epFinalExtra[i] = finalExtra;
    }
    const shieldBlocked: Record<string, boolean> = {};
    const hasShield = (id: string) =>
      !e.final && !noDepartures && !!ps[id]?.personalShield;
    // Betrayal pass: every successful betrayer gets +5, each victim loses at most 10 per episode (unless shielded)
    const betrayalLoss: Record<string, number> = {};
    if (!e.final) {
      for (let i of active) {
        let p = ps[i];
        if (
          p.chip === chips[3] &&
          hit(i, "ban") &&
          active.includes(p.rival) &&
          !hit(p.rival, "ban")
        ) {
          if (hasShield(p.rival)) {
            shieldBlocked[p.rival] = true;
            scores[i].lines.push({
              round: e.id,
              label: "Betrayal · blocked by " + p.rival + "’s Safe Passage",
              value: 0,
            });
            continue;
          }
          scores[i].lines.push({
            round: e.id,
            label: "Betrayal · from " + p.rival,
            value: 5,
          });
          epOrd[i] = (epOrd[i] || 0) + 5;
          const alreadyLost = betrayalLoss[p.rival] || 0;
          const loss = Math.min(5, Math.max(0, 10 - alreadyLost));
          if (loss > 0) {
            scores[p.rival].lines.push({
              round: e.id,
              label: "Betrayal · to " + i,
              value: -loss,
            });
            epOrd[p.rival] = (epOrd[p.rival] || 0) - loss;
            betrayalLoss[p.rival] = alreadyLost + loss;
          }
        }
      }
    }
    // Targeted Poisoned Chalice pass: halve targeted victim's positive episode total once, capped at 15 lost, rounded in victim's favour
    const poisonedBy: Record<string, string[]> = {};
    if (!e.final) {
      for (let i of active) {
        let p = ps[i];
        if (
          p.chip === chips[4] &&
          p.rival &&
          p.rival !== i &&
          active.includes(p.rival) &&
          (hit(i, "ban") || hit(i, "kill"))
        ) {
          if (hasShield(p.rival)) {
            shieldBlocked[p.rival] = true;
            scores[i].lines.push({
              round: e.id,
              label: "Poisoned Chalice · blocked by " + p.rival + "’s Safe Passage",
              value: 0,
            });
          } else {
            (poisonedBy[p.rival] ??= []).push(i);
          }
        }
      }
    }
    for (let i of active) {
      if (shieldBlocked[i]) {
        scores[i].lines.push({
          round: e.id,
          label: "Safe Passage did its job!",
          value: 0,
        });
      }
      let totalEp = (epOrd[i] || 0) + (epFinalExtra[i] || 0);
      if (!e.final && poisonedBy[i]?.length && totalEp > 0) {
        const cut = Math.min(15, Math.floor(totalEp / 2));
        if (cut > 0) {
          scores[i].lines.push({
            round: e.id,
            label: "Poisoned Chalice · from " + poisonedBy[i].join(", "),
            value: -cut,
          });
          epOrd[i] = (epOrd[i] || 0) - cut;
          totalEp -= cut;
        }
      }
      scores[i].log[e.id] = (scores[i].log[e.id] || 0) + totalEp;
      scores[i].formPts += epOrd[i] || 0;
      if (ps[i]?.catchUp) {
        scores[i].catchUpPts += totalEp;
        if (!scores[i].catchUpEps.includes(e.id))
          scores[i].catchUpEps.push(e.id);
        if (isApproved(e.id, i)) {
          scores[i].catchUpApprovedPts += totalEp;
          if (!scores[i].catchUpApprovedEps.includes(e.id))
            scores[i].catchUpApprovedEps.push(e.id);
        }
      }
    }
    for (let i of allIds) {
      let s = scores[i],
        p = isCounted("1", i) ? picks["1"]?.[i] : undefined,
        p1Meta: { catchUp?: boolean; approved?: boolean } =
          p?.catchUp
            ? { catchUp: true, ...(isApproved("1", i) ? { approved: true } : {}) }
            : {};
      s.total += s.log[e.id] || 0;
      if (p) {
        let delta = 0;
        const award = (label: string, value: number) => {
          delta += value;
          s.lines.push({ round: "Series", label, value, ...p1Meta });
        };
        if (e.id === "1" && r.original.length) {
          const resolved = resolveOriginalTraitors(p, seatOrder);
          const pickedOrig = resolved.names;
          let hits = pickedOrig.filter((x) => r.original.includes(x)).length;
          award(
            (resolved.fromDice ? "Starting Traitors (🎲 dice)" : "Starting Traitors") +
              " · " +
              hits +
              " correct",
            5 * hits,
          );
          if (
            hits === r.original.length &&
            pickedOrig.length === r.original.length
          )
            award("All starting Traitors", 10);
          award("Starting count", p.count === r.original.length ? 5 : 0);
        }
        // Three-way earlyRemoval twist
        if (p.earlyRemoval && !seenTwists.has("earlyRemovalSettled")) {
          const hadReturn =
            seenTwists.has("earlyReturn") || epTwists.has("earlyReturn");
          const hadExit =
            seenTwists.has("earlyExit") || epTwists.has("earlyExit");
          if (epTwists.has("earlyReturn")) {
            const value = p.earlyRemoval === "Returns" ? 3 : 0;
            delta += value;
            s.lines.push({
              round: e.id,
              label: "Early removal twist",
              value,
              ...p1Meta,
            });
          } else if (e.final) {
            const outcome = hadReturn
              ? "Returns"
              : hadExit
                ? "No return"
                : "None";
            const value = p.earlyRemoval === outcome ? 3 : 0;
            delta += value;
            s.lines.push({
              round: e.id,
              label: "Early removal twist",
              value,
              ...p1Meta,
            });
          }
        }
        // Yes/No twists
        for (const t of twistList) {
          if (t.key === "earlyRemoval") continue;
          const pick = p[t.key];
          if (!pick) continue;
          if (seenTwists.has(t.key)) continue;
          if (epTwists.has(t.key)) {
            const value = pick === "Yes" ? 3 : 0;
            delta += value;
            s.lines.push({ round: e.id, label: t.short, value, ...p1Meta });
          } else if (e.final) {
            const value = pick === "No" ? 3 : 0;
            delta += value;
            s.lines.push({ round: e.id, label: t.short, value, ...p1Meta });
          }
        }
        if (e.final) {
          const value = [5, 2][Math.abs(p.removed - r.removed)] || 0;
          delta += value;
          s.lines.push({
            round: "Series",
            label: "Traitors removed",
            value,
            ...p1Meta,
          });
        }
        s.pre += delta;
        s.total += delta;
        if (p.catchUp) {
          s.catchUpPts += delta;
          if (!s.catchUpEps.includes("1")) s.catchUpEps.push("1");
          if (isApproved("1", i)) {
            s.catchUpApprovedPts += delta;
            if (!s.catchUpApprovedEps.includes("1"))
              s.catchUpApprovedEps.push("1");
          }
        }
      } else if (e.final) {
        // Late joiners: cap half-value removed estimate before Episode 3 (Ep 2 only, never Final)
        const firstEp = episodes.find((a) => isCounted(a.id, i));
        const first = firstEp ? picks[firstEp.id]?.[i] : undefined;
        if (
          firstEp &&
          !firstEp.final &&
          +firstEp.id < 3 &&
          first?.removed != null
        ) {
          const value = [2, 1][Math.abs(first.removed - r.removed)] || 0;
          const firstMeta: { catchUp?: boolean; approved?: boolean } =
            first.catchUp
              ? {
                  catchUp: true,
                  ...(isApproved(firstEp.id, i) ? { approved: true } : {}),
                }
              : {};
          s.pre += value;
          s.total += value;
          s.lines.push({
            round: "Series",
            label: "Traitors removed",
            value,
            ...firstMeta,
          });
          if (first.catchUp) {
            s.catchUpPts += value;
            if (isApproved(firstEp.id, i)) s.catchUpApprovedPts += value;
          }
        }
      }
      s.avg = s.n ? +(s.total / s.n).toFixed(1) : 0;
      s.formAvg = s.n ? +(s.formPts / s.n).toFixed(1) : 0;
    }
    if (epTwists.has("earlyReturn")) seenTwists.add("earlyRemovalSettled");
    for (const k of epTwists) seenTwists.add(k);
  }
  return Object.fromEntries(ids.map((id) => [id, scores[id]]));
}

export function leagueAwards(
  players: string[],
  late: string[],
  picks: Record<string, Record<string, PickRow>>,
): Record<string, string> {
  const hasEarlyPicks = players.some(id => picks["1"]?.[id] || picks["2"]?.[id]);
  const lateCount = players.filter(id => late.includes(id)).length;
  return {
    Champion: "total",
    ...(hasEarlyPicks && { "Master Detective": "pre" }),
    "Round Table Oracle": "ban",
    "Grim Reaper": "kill",
    "Lone Wolf": "lone",
    ...(lateCount > 0 && lateCount < players.length && { "Fashionably Late": "avg" }),
    "Faithfully Wrong": "miss",
    "Games champion": "games",
  };
}

/** Builds a PickRow from raw form data, leaving target blank only when Dagger/Split Vote still needs an explicit choice. */
export function buildPickPayload(
  e: Pick<Episode, "id" | "final" | "closed" | "noBan">,
  d: Record<string, string | undefined>,
  isCatchUp = false,
): PickRow {
  const rawDice = (d.dice || "")
    .split(",")
    .map((v) => Number(v.trim()))
    .filter((n) => Number.isInteger(n) && n >= 1 && n <= 30);
  const uniqueDice = [...new Set(rawDice)].slice(0, 5);
  const origNames = [d.o0, d.o1, d.o2, d.o3, d.o4].filter(
    (v): v is string => Boolean(v),
  );
  const chip =
    e.final || isCatchUp || (e.noBan && e.closed) ? "" : d.chip || "";
  const needsTargetChoice =
    (chip === chips[0] || chip === chips[1]) && !e.closed && !e.noBan;
  const rawTarget = e.closed
    ? "ban"
    : e.noBan
      ? "kill"
      : d.target === "ban" || d.target === "kill"
        ? d.target
        : needsTargetChoice
          ? ""
          : "ban";
  return {
    ban: e.noBan ? "" : d.ban || "",
    kill: e.closed ? "" : d.kill || "",
    offer: d.offer || "",
    shield: e.id !== "1" && !e.final ? d.shield || "" : "",
    extra: d.extra || "",
    rival: e.final || isCatchUp ? "" : d.rival || "",
    chip,
    personalShield:
      e.final || isCatchUp || (e.noBan && e.closed)
        ? false
        : Boolean(d.personalShield),
    ...(isCatchUp ? { catchUp: true } : {}),
    side: d.side || "Faithful",
    target: rawTarget,
    stake: +(d.stake ?? 0) || 0,
    removed: +(d.removed ?? 0) || 0,
    count: +(d.count ?? 0) || 0,
    last: [d.last0, d.last1].filter((v): v is string => Boolean(v)),
    original: origNames,
    dice: origNames.length ? [] : uniqueDice,
    earlyRemoval: d.earlyRemoval || "",
    secretPair: d.secretPair || "",
    plainSight: d.plainSight || "",
    anyRecruit: d.anyRecruit || "",
    shieldBlock: d.shieldBlock || "",
    secretTraitor: d.secretTraitor || "",
  };
}

/** Ensures target satisfies Firestore's `in ['ban', 'kill']` rule before saving. */
export function finalizePickTarget(p: PickRow): PickRow {
  if (p.target !== "ban" && p.target !== "kill") p.target = "ban";
  return p;
}

/** Shows the inline "How to play" reminder until 2 dismissals, then only on the first episode of each week (except Ep 3). */
export function shouldShowHowToPlayReminder(
  ep: Pick<Episode, "id" | "date">,
  eps: Array<Pick<Episode, "id" | "date">>,
  dismissedCount: number,
): boolean {
  if (dismissedCount < 2) return true;
  if (ep.id === "3") return false;
  if (!ep.date) return false;
  const epWeek = week(ep.date);
  const firstInWeek = eps
    .filter((a) => a.date && week(a.date) === epWeek)
    .toSorted((a, b) => +a.id - +b.id)[0];
  return firstInWeek?.id === ep.id;
}


