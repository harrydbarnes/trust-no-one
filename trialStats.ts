import { week, bestDays } from "./engine.ts";
export const names: Record<string, string> = {
  TraitorTile: "Traitor Tile",
  Breakfast: "Breakfast Tables",
  Spot: "Spot the Traitor",
  ChestHunt: "The Armoury",
};
const keys = Object.keys(names);
type Row = { id: string; date: string; game: string; points: number };
const first = "2027-01-01";
export const shift = (date: string, n: number) =>
  new Date(Date.parse(date) + 86400000 * n).toISOString().slice(0, 10);
const label = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
const sum = (rows: Row[]) => rows.reduce((n, r) => n + r.points, 0);
const unique = (a: string[]) => [...new Set(a)];
function ranked(rows: Row[], value: (r: Row[]) => number) {
  return unique(rows.map((r) => r.id))
    .map((id) => {
      const list = rows.filter((r) => r.id === id);
      return { id, list, points: value(list) };
    })
    .sort((a, b) => b.points - a.points);
}
function winners(rows: Row[], value = sum) {
  const order = ranked(rows, value);
  return order.filter((r) => r.points === order[0].points);
}
function days(rows: Row[]) {
  const totals: Record<string, number> = {};
  for (const r of rows) totals[r.date] = (totals[r.date] || 0) + r.points;
  return totals;
}
const weekly = (rows: Row[]) => bestDays(days(rows));
const series = (rows: Row[]) =>
  unique(rows.map((r) => week(r.date))).reduce(
    (n, w) => n + weekly(rows.filter((r) => week(r.date) === w)),
    0,
  );
export function standings(
  rows: Row[],
  period: string,
  today: string,
  badge: (s: string) => string,
) {
  const start =
    period === "daily" ? today : period === "weekly" ? week(today) : first;
  const value =
    period === "daily" ? sum : period === "weekly" ? weekly : series;
  const order = ranked(
    rows.filter((r) => r.date >= start && r.date <= today),
    value,
  );
  return (
    order
      .map(({ id, points, list }, i) => {
        const rank = order.findIndex((r) => r.points === points) + 1;
        const counted = new Set<string>();
        for (const w of unique(list.map((r) => week(r.date)))) {
          const d = days(list.filter((r) => week(r.date) === w));
          Object.keys(d)
            .sort((a, b) => d[b] - d[a] || a.localeCompare(b))
            .slice(0, 5)
            .forEach((k) => counted.add(k));
        }
        return (
          '<details class="trialRank"><summary><span>' +
          rank +
          ". " +
          badge(id) +
          "</span><strong>" +
          points +
          ' pts</strong></summary><dl class="pointList">' +
          keys
            .map((k) => {
              const matches = list.filter(
                (r) => r.game === k && counted.has(r.date),
              );
              return (
                "<div><dt>" +
                names[k] +
                "</dt><dd>" +
                (matches.length ? sum(matches) : "–") +
                "</dd></div>"
              );
            })
            .join("") +
          "</dl>" +
          (period === "daily"
            ? ""
            : "<small>From your best five daily totals each week.</small>") +
          "</details>"
        );
      })
      .join("") || "<p>No scores yet for this period.</p>"
  );
}
export function trophies(
  rows: Row[],
  today: string,
  end: string,
  badge: (s: string) => string,
  viewer?: string,
  seenCount = 0,
) {
  const past = rows.filter(
    (r) => r.date >= first && r.date <= end && (r.date < today || end <= today),
  );
  if (!past.length) return "";
  const earned: string[] = [];
  let collecting = true;
  const note = (title: string, ids: string[]) => {
    if (collecting && viewer && ids.includes(viewer)) earned.push(title);
  };
  const dates = unique(past.map((r) => r.date))
    .sort()
    .reverse();
  const daily = new Map<string, number>(),
    weeks = new Map<string, number>();
  const add = (m: Map<string, number>, id: string) =>
    m.set(id, (m.get(id) || 0) + 1);
  const people = (ids: string[]) => ids.map(badge).join(" · ");
  const award = (title: string, rr: Row[], value = sum) => {
    const top = winners(rr, value);
    note(
      title,
      top.map((r) => r.id),
    );
    return top.length
      ? "<p><strong>" +
          title +
          "</strong> · " +
          top[0].points +
          " pts<br>" +
          people(top.map((r) => r.id)) +
          "</p>"
      : "";
  };
  const line = (t: string, ids: string[]) => {
    note(t, ids);
    return ids.length
      ? "<p><strong>" + t + "</strong><br>" + people(ids) + "</p>"
      : "";
  };
  const yesterday = past.filter((r) => r.date === shift(today, -1));
  const dayCards = dates
    .map((d) => {
      const rr = past.filter((r) => r.date === d);
      winners(rr).forEach((r) => add(daily, r.id));
      const a = ranked(rr, sum);
      return (
        "<details><summary>" +
        label(d) +
        "</summary>" +
        award("Lord of the Castle", rr) +
        line(
          "Perfect Day · 40/40",
          a.filter((r) => r.points === 40).map((r) => r.id),
        ) +
        line(
          "Survived the Night · all four",
          a.filter((r) => r.list.length === 4).map((r) => r.id),
        ) +
        line(
          "Flawless Faithful · at least one 10",
          a.filter((r) => r.list.some((g) => g.points === 10)).map((r) => r.id),
        ) +
        "</details>"
      );
    })
    .join("");
  const titles = [
    "The Codebreaker",
    "Head of the Table",
    "The Detective",
    "The Armourer",
  ];
  const gameAwards = (rr: Row[], v: typeof sum) =>
    keys
      .map((k, i) =>
        award(
          titles[i] + " · " + names[k],
          rr.filter((r) => r.game === k),
          v,
        ),
      )
      .join("");
  const weeklyCards = unique(dates.map(week))
    .map((w) => {
      const last = shift(w, 6) < end ? shift(w, 6) : end;
      if (last >= today && end > today) return "";
      const start = w < first ? first : w;
      const rr = past.filter((r) => week(r.date) === w);
      winners(rr, weekly).forEach((r) => add(weeks, r.id));
      const length = (Date.parse(last) - Date.parse(start)) / 86400000 + 1;
      return (
        "<details><summary>" +
        label(start) +
        " to " +
        label(last) +
        "</summary>" +
        award("Keeper of the Castle", rr, weekly) +
        gameAwards(rr, weekly) +
        line(
          "Ever Faithful · every trial",
          ranked(rr, sum)
            .filter((r) => r.list.length === 4 * length)
            .map((r) => r.id),
        ) +
        "</details>"
      );
    })
    .join("");
  const streak = (rr: Row[]) => {
    let n = 0,
      best = 0,
      prev = "";
    for (const d of unique(rr.map((r) => r.date)).sort()) {
      n = prev && shift(prev, 1) === d ? n + 1 : 1;
      best = Math.max(n, best);
      prev = d;
    }
    return best;
  };
  const record = (title: string, v: typeof sum) => {
    const best = winners(past, v);
    return best[0]?.points
      ? line(
          title + " · " + best[0].points,
          best.map((r) => r.id),
        )
      : "";
  };
  collecting = false;
  const yesterdayCard = yesterday.length
    ? '<section class="panel">' +
      award("Yesterday’s Lord of the Castle", yesterday) +
      "</section>"
    : "";
  collecting = end <= today;
  const seriesCards =
    "<h3>" +
    (end <= today ? "Series awards" : "Series so far") +
    "</h3>" +
    award("Games Champion", past, series) +
    record("Daily wins", (r) => daily.get(r[0].id) || 0) +
    record("Weekly wins", (r) => weeks.get(r[0].id) || 0) +
    record("Perfect scores", (r) => r.filter((x) => x.points === 10).length) +
    record("Longest streak in days", streak) +
    "<details><summary>Individual game leaders</summary>" +
    gameAwards(past, series) +
    "</details><h3>Weekly awards</h3>" +
    (weeklyCards || "<p>Available after the first week.</p>") +
    "<h3>Daily awards</h3>" +
    dayCards;
  if (viewer && !earned.length) return yesterdayCard;
  const count = earned.length - seenCount;
  const prompt =
    count > 0
      ? `<strong role="status">You’ve won ${count === 1 ? "a new trophy" : count + " new trophies"}!</strong>`
      : "";
  return (
    yesterdayCard +
    `<details class="panel honours cabinet" data-earned="${earned.length}"><summary>Trophy cabinet ${prompt}</summary>
      ${
        earned.length
          ? `<h3>Your trophies</h3>${unique(earned)
              .map(
                (title) =>
                  `<p>${title} × ${earned.filter((item) => item === title).length}</p>`,
              )
              .join("")}`
          : ""
      }
      <p>Ties share awards. Times never affect scores.</p>${seriesCards}</details>`
  );
}
export const clockText = (s: number) =>
  Math.floor(s / 60) + "m " + (s % 60) + "s";
export type Metric = {
  date: string;
  id: string;
  game: string;
  event: string;
  seconds?: number;
  attempts?: number;
  mask?: number;
  cursed?: boolean;
};
const median = (list: number[]) => {
  const a = list.slice().sort((x, y) => x - y);
  return Math.round(
    (a[Math.floor((a.length - 1) / 2)] + a[Math.floor(a.length / 2)]) / 2,
  );
};
export function insights(
  events: Metric[],
  scores: Row[],
  today: string,
  groupNames?: (d: string) => string[],
) {
  const count = (ev: string) => events.filter((e) => e.event === ev).length;
  const ids = (ev: string) =>
    unique(events.filter((e) => e.event === ev).map((e) => e.id)).length;
  const percent = (n: number, d: number) =>
    d ? Math.round((n * 100) / d) + "%" : "–";
  const avg = (a: number[]) =>
    a.length ? (a.reduce((n, x) => n + x, 0) / a.length).toFixed(1) : "–";
  const key = (r: Row | Metric) => JSON.stringify([r.date, r.id, r.game]);
  const results = new Map(scores.map((r) => [key(r), r]));
  const starts = events.filter((e) => e.event === "start");
  const visits = events.filter((e) => e.event === "visit");
  const users = unique(visits.map((e) => e.id));
  const returning = users.filter(
    (id) =>
      unique(visits.filter((e) => e.id === id).map((e) => e.date)).length > 1,
  );
  const full = unique(
    starts
      .filter((e) => results.has(key(e)))
      .map((e) => JSON.stringify([e.id, e.date])),
  ).filter(
    (k) =>
      starts.filter(
        (e) => JSON.stringify([e.id, e.date]) === k && results.has(key(e)),
      ).length === 4,
  );
  const summary =
    "<p>" +
    users.length +
    " league visitors · " +
    returning.length +
    " on multiple days · " +
    ids("hub") +
    " opened Games · " +
    count("share") +
    " share actions · " +
    full.length +
    " full days across players</p>";
  const details = keys
    .map((k) => {
      const list = events.filter((e) => e.game === k);
      const begun = list.filter((e) => e.event === "start");
      const done = begun
        .map((e) => results.get(key(e)))
        .filter((r): r is Row => !!r);
      const values = done.map((r) => r.points);
      const solved = values.filter((v) =>
        k === "Breakfast" ? v >= 8 : v > 0,
      ).length;
      const stats = list.filter(
        (e) => e.event === "finish" && results.has(key(e)),
      );
      const seconds = stats.flatMap((e) => (e.seconds ? [e.seconds] : []));
      const tally = (ev: string) => list.filter((e) => e.event === ev).length;
      const dropped = begun.filter(
        (e) => e.date < today && !results.has(key(e)),
      ).length;
      const extra =
        k === "Spot"
          ? percent(values.filter((v) => v === 10).length, done.length) +
            " right first time"
          : k === "Breakfast"
            ? avg(stats.map((e) => e.attempts!)) +
              " mistakes · " +
              avg(
                stats.map(
                  (e) => [1, 2, 4, 8].filter((b) => e.mask! & b).length,
                ),
              ) +
              " groups found"
            : k === "ChestHunt"
              ? avg(stats.map((e) => e.attempts!)) +
                " chests · " +
                percent(stats.filter((e) => e.cursed).length, stats.length) +
                " found the curse"
              : avg(stats.map((e) => e.attempts!)) + " guesses";
      return (
        "<details><summary>" +
        names[k] +
        " · " +
        percent(done.length, begun.length) +
        " complete · " +
        avg(values) +
        "/10</summary><p>" +
        tally("room") +
        " visits · " +
        begun.length +
        " starts · " +
        done.length +
        " finishes · " +
        dropped +
        " unfinished on past days · " +
        tally("resume") +
        " resumed · " +
        tally("help") +
        " help views</p><p>" +
        percent(solved, done.length) +
        " solved among finishers · median " +
        (values.length ? median(values.map((v) => v * 10)) / 10 : "–") +
        " points · median time " +
        (seconds.length ? clockText(median(seconds)) : "–") +
        "</p><p>" +
        extra +
        '</p><p>Scores from 0 to 10</p><div class="scoreBins">' +
        Array.from(
          { length: 11 },
          (_, n) =>
            "<span>" +
            n +
            "<br><b>" +
            values.filter((v) => v === n).length +
            "</b></span>",
        ).join("") +
        "</div></details>"
      );
    })
    .join("");
  const daily = unique(events.map((e) => e.date))
    .sort()
    .reverse()
    .map((d) => {
      const visitors = visits.filter((e) => e.date === d);
      const breakfast = events.filter(
        (e) => e.date === d && e.game === "Breakfast" && e.event === "finish",
      );
      const groups = [1, 2, 4, 8].map(
        (b) => breakfast.filter((e) => e.mask! & b).length,
      );
      return (
        "<details><summary>" +
        label(d) +
        " · " +
        visitors.length +
        " visitors</summary>" +
        keys
          .map((k) => {
            const a = starts.filter((e) => e.game === k && e.date === d);
            const v = a.flatMap((e) => {
              const r = results.get(key(e));
              return r ? [r.points] : [];
            });
            const mean = Number(avg(v));
            const flag =
              v.length >= 5 && d < today
                ? mean < 5
                  ? " · review difficulty"
                  : mean >= 9
                    ? " · high scores"
                    : ""
                : "";
            return (
              "<p>" +
              names[k] +
              " · " +
              v.length +
              "/" +
              a.length +
              " finished · " +
              avg(v) +
              "/10" +
              flag +
              "</p>"
            );
          })
          .join("") +
        (breakfast.length && d < today && groupNames
          ? "<p>Breakfast Tables · groups found by finishers</p>" +
            groupNames(d)
              .map((name, i) => ({ name, count: groups[i] }))
              .sort((a, b) => a.count - b.count)
              .map(
                (g) =>
                  "<p>" +
                  g.name +
                  " · " +
                  g.count +
                  "/" +
                  breakfast.length +
                  "</p>",
              )
              .join("")
          : "") +
        "</details>"
      );
    })
    .join("");
  return (
    summary +
    details +
    "<h3>By day</h3>" +
    daily +
    "<small>One record per action, league player and day for each game. A finish includes a loss. Only recorded starts count. Today is provisional. Difficulty flags need five finishes.</small>"
  );
}
