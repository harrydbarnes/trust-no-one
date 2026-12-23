import { lock, type Episode } from "./engine.ts";
export type Feed = {
  checked: string;
  newsAt?: string;
  scheduleAt?: string;
  resultsAt?: string;
  dates?: Record<string, { date: string; time: string }>;
  episodes?: Record<string, string>;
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
