import { lock, type Episode } from "./engine.ts";
export type Feed = {
  checked: string;
  newsAt?: string;
  scheduleAt?: string;
  resultsAt?: string;
  dates?: Record<string, { date: string; time: string; final?: boolean }>;
  episodes?: Record<string, string>;
  shortlists?: Record<
    string,
    { ban?: string[]; kill?: string[]; source?: string }
  >;
};
export function proposals(feed: Feed, episodes: Episode[], time: number) {
  return Object.entries(feed.dates || {})
    .flatMap(([id, d]) => {
      const existing = episodes[+id - 1];
      if (
        !/^2027-0[12]-\d\d$/.test(d.date) ||
        !/^\d+$/.test(id) ||
        (existing && lock(existing) <= time)
      )
        return [];
      if (existing?.date === d.date && d.time === "20:00") return [];
      const available =
        +id <= episodes.length + 1 &&
        !episodes[+id - 2]?.final &&
        Date.parse(d.date + "T20:00Z") > time;
      return [{ id, ...d, available, change: !!existing }];
    })
    .sort((a, b) => +a.id - +b.id);
}
export function readDraft(
  feed: Feed,
  id: string,
  seen: number,
  cast: string[],
) {
  const raw = feed.episodes?.[id];
  if (!raw || +id > seen) return null;
  try {
    const row = JSON.parse(
      new TextDecoder().decode(
        Uint8Array.from(atob(raw), (x) => x.charCodeAt(0)),
      ),
    );
    const unknown: string[] = [];
    function names(key: string) {
      return row[key].flatMap((n: string) => {
        const full = cast.find((c) => c.toLowerCase() === n.toLowerCase());
        if (full) return [full];
        const first = n.split(" ")[0];
        const short = cast.filter(
          (c) => c.toLowerCase() === first.toLowerCase(),
        );
        const same = [...row.ban, ...row.kill].filter(
          (v: string) => v.split(" ")[0] === first,
        );
        if (short.length === 1 && same.length === 1) return short;
        unknown.push(n);
        return [];
      });
    }
    const reports = (row.reports || []).filter(
      (r: any) =>
        typeof r.url === "string" &&
        r.url.startsWith("https://www.radiotimes.com/") &&
        [...row.ban, ...row.kill].includes(r.name),
    );
    return { ban: names("ban"), kill: names("kill"), unknown, reports };
  } catch {
    return null;
  }
}

export function readShortlist(feed: Feed, id: string, cast: string[]) {
  const row = feed.shortlists?.[id];
  if (!row) return null;
  const match = (list?: string[]) =>
    [
      ...new Set(
        (list || []).flatMap((n) => {
          const full = cast.find((c) => c.toLowerCase() === n.toLowerCase());
          return full ? [full] : [];
        }),
      ),
    ];
  const ban = match(row.ban);
  const kill = match(row.kill);
  if (!ban.length && !kill.length) return null;
  return { ban, kill, source: row.source || "" };
}

// Only extend an established schedule. A truncated listing is not a finale.
export function additions(feed: Feed, episodes: Episode[], now: number) {
  const dates = feed.dates,
    age = now - Date.parse(feed.scheduleAt || "");
  const rows: Episode[] = [];
  if (
    !dates ||
    !episodes.length ||
    !(age >= 0 && age < 36 * 3600000) ||
    feed.checked !== feed.scheduleAt
  )
    return rows;
  if (
    episodes.some(
      (e, i) =>
        e.final ||
        e.id !== String(i + 1) ||
        dates[e.id]?.date !== e.date ||
        dates[e.id]?.final,
    )
  )
    return rows;
  const valid = (date: string) =>
    /^2027-0[12]-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date;
  let last = episodes[episodes.length - 1].date;
  for (let n = episodes.length + 1; n <= 30; n++) {
    const d = dates[n],
      next = dates[n + 1];
    if (
      !d ||
      !valid(d.date) ||
      d.date <= last ||
      d.time !== "20:00" ||
      Date.parse(d.date + "T20:00Z") <= now
    )
      break;
    if (
      d.final
        ? Object.keys(dates).some((k) => +k > n)
        : !next || !valid(next.date) || next.date <= d.date
    )
      break;
    rows.push({ id: String(n), date: d.date, closed: false, final: !!d.final });
    last = d.date;
    if (d.final) break;
  }
  return rows;
}
