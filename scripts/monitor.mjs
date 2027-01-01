import { parse } from "parse5";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const now = () => new Date().toISOString();
function fetchPublic(url) {
  return JSON.parse(download(url));
}
function download(url) {
  return execFileSync(
    "curl",
    [
      "--fail",
      "--silent",
      "--show-error",
      "--retry",
      "1",
      "--max-time",
      "15",
      "--user-agent",
      "TrustNoOne/1.0 (https://github.com/harrydbarnes/trust-no-one)",
      url,
    ],
    { maxBuffer: 4e6 },
  ).toString();
}
export function schedule(data) {
  const dates = {};
  for (const e of data) {
    if (
      e.season !== 5 ||
      e.type !== "regular" ||
      !Number.isInteger(e.number) ||
      e.number < 1 ||
      e.number > 30 ||
      !/^2027-0[12]-\d\d$/.test(e.airdate)
    )
      continue;
    if (dates[e.number]) throw Error("Duplicate episode");
    dates[e.number] = {
      date: e.airdate,
      time: e.airtime || "TBC",
      final:
        ["season", "series"].includes(e.finaleType) ||
        /^(the )?(grand )?final(e)?$/i.test(e.name || ""),
    };
  }
  if (!dates[1]) throw Error("No numbered premiere");
  return dates;
}
function text(node) {
  if (["sup", "script", "style"].includes(node.tagName)) return "";
  return node.value ?? (node.childNodes || []).map(text).join(" ");
}
export function departures(html) {
  const results = {};
  function visit(n, table = false) {
    if (n.tagName === "table")
      table = n.attrs.some(
        (a) => a.name === "class" && a.value.split(/\s+/).includes("wikitable"),
      );
    if (table && n.tagName === "tr") {
      const cells = n.childNodes
        .filter((c) => ["th", "td"].includes(c.tagName))
        .map((c) => text(c).replace(/\s+/g, " ").trim());
      const name = cells[0];
      if (!name || name.length > 65 || !/^\d{2}$/.test(cells[1])) return;
      for (const cell of cells.slice(2)) {
        const match = cell.match(
          /^(Banished|Murdered)\s*\(?\s*Episode\s+(\d{1,2})\s*\)?$/i,
        );
        if (!match) continue;
        const event = (results[+match[2]] ??= { ban: [], kill: [] });
        const picks =
          event[match[1].toLowerCase() === "banished" ? "ban" : "kill"];
        if (!picks.includes(name)) picks.push(name);
      }
    }
    for (const c of n.childNodes || []) visit(c, table);
  }
  visit(parse(html));
  return results;
}
export function newsMatches(rss, airdate, row) {
  const start = Date.parse(airdate + "T20:00Z");
  const matches = [];
  for (const block of rss.match(/<item>[\s\S]*?<\/item>/gi) || []) {
    const tag = (k) =>
      block
        .split("<" + k + ">")[1]
        ?.split("</" + k + ">")[0]
        ?.replace(/<!\[CDATA\[|\]\]>/g, "") || "";
    const ts = Date.parse(tag("pubDate"));
    const url = tag("link").trim();
    if (
      !(ts >= start && ts < start + 18 * 3600000) ||
      !url.startsWith("https://www.radiotimes.com/")
    )
      continue;
    const copy = text(parse(tag("title") + ". " + tag("description")))
      .replace(/\s+/g, " ")
      .toLowerCase();
    if (
      !copy.includes("the traitors") ||
      /celebrity|\bus version\b|\bpreview\b/.test(copy)
    )
      continue;
    for (const k of ["ban", "kill"])
      for (const n of row[k]) {
        const event = k === "ban" ? "banished" : "murdered";
        const name = n.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (
          new RegExp(
            "(?:^|\\s)" + name + " (?:was|is|has been) " + event + "\\b",
          ).test(copy)
        )
          matches.push({ name: n, event, url });
      }
  }
  return matches;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const file = "public/broadcast.json";
  let feed = { checked: "" };
  try {
    feed = JSON.parse(readFileSync(file, "utf8"));
  } catch {}
  if (process.env.GITHUB_ACTIONS) {
    try {
      const old = fetchPublic(
        "https://harrydbarnes.github.io/trust-no-one/broadcast.json",
      );
      if (old.checked > (feed.checked || "") && old.dates) feed = old;
    } catch {}
  }
  feed.checked = now();
  let rss = "";
  try {
    rss = download("https://www.radiotimes.com/feed/");
    if (rss.includes("<item>")) feed.newsAt = feed.checked;
  } catch {
    console.warn("::warning::Radio Times feed unavailable.");
  }
  try {
    const data = fetchPublic("https://api.tvmaze.com/seasons/191161/episodes");
    feed.dates = schedule(data);
    feed.scheduleAt = feed.checked;
  } catch {
    console.warn("::warning::TVmaze unavailable. Keeping last known schedule.");
  }
  try {
    const wiki = fetchPublic(
      "https://en.wikipedia.org/w/api.php?action=parse&page=The_Traitors_(British_TV_series)_series_5&prop=text&format=json&origin=*",
    );
    if (!wiki.parse?.text?.["*"]) throw Error();
    const entries = departures(wiki.parse.text["*"]);
    const nextEpisodes = Object.fromEntries(
      Object.entries(entries)
        .filter(
          ([id]) =>
            feed.dates?.[id] &&
            Date.parse(feed.dates[id].date + "T20:00:00Z") <= Date.now(),
        )
        .map(([id, row]) => [
          id,
          Buffer.from(
            JSON.stringify({
              ...row,
              reports: newsMatches(rss, feed.dates[id].date, row),
            }),
          ).toString("base64"),
        ]),
    );
    const hadEpisodes = Object.keys(feed.episodes || {}).length > 0;
    if (Object.keys(nextEpisodes).length || !hadEpisodes) {
      feed.episodes = nextEpisodes;
      feed.resultsAt = feed.checked;
    } else {
      console.warn(
        "::warning::Wikipedia parser returned no departures; keeping previous drafts.",
      );
    }
  } catch {
    console.warn("::warning::Wikipedia unavailable. Review manually.");
  }
const CAST_NAMES = [
  "Amiel","Amiyna","Andrew","Caroline","Chloe","Clare","Courtney","Curtis",
  "Foyzer","Henry","Jack","JJ","Josh","Kamala","Maddy","Neil","Pippa",
  "Rebecca","Sharon","Shay","Sue","Taylor","Trisha",
];

function detectShortlists(rss, dates) {
  if (!rss || !dates) return {};
  const nowMs = Date.now();
  const nextEp = Object.entries(dates)
    .filter(([, d]) => d?.date && Date.parse(d.date + "T20:00Z") > nowMs)
    .sort((a, b) => +a[0] - +b[0])[0];
  if (!nextEp) return {};
  const [nextId] = nextEp;
  const items = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].map((m) => m[1]);
  const killSet = new Set();
  const banSet = new Set();
  let source = "";
  for (const item of items) {
    const title = (item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "");
    const desc = (item.match(/<description>([\s\S]*?)<\/description>/)?.[1] || "").replace(/<!\[CDATA\[|\]\]>/g, "");
    const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
    const text = `${title} ${desc}`;
    if (!/traitors/i.test(text)) continue;
    const isMurderCue = /\b(shortlist|up for murder|face murder|death match|in danger of murder|murdered next)\b/i.test(text);
    const isBanCue = /\b(face banishment|up for banishment|banishment shortlist)\b/i.test(text);
    if (!isMurderCue && !isBanCue) continue;
    const mentioned = CAST_NAMES.filter((n) => new RegExp(`\\b${n}\\b`, "i").test(text));
    if (mentioned.length >= 2 && mentioned.length <= 5) {
      if (isMurderCue) mentioned.forEach((n) => killSet.add(n));
      if (isBanCue) mentioned.forEach((n) => banSet.add(n));
      if (!source && link) source = link;
    }
  }
  if (!killSet.size && !banSet.size) return {};
  return {
    [nextId]: {
      ...(banSet.size ? { ban: [...banSet] } : {}),
      ...(killSet.size ? { kill: [...killSet] } : {}),
      ...(source ? { source } : {}),
    },
  };
}

  const detected = detectShortlists(rss, feed.dates);
  if (Object.keys(detected).length) feed.shortlists = detected;
  writeFileSync(file, JSON.stringify(feed, null, 2) + "\n");
  console.log(
    "Schedule entries",
    Object.keys(feed.dates || {}).length,
    "episodes with drafts",
    Object.keys(feed.episodes || {}).length,
  );
}
