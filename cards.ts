import { week, type Episode, type tally } from "./engine.ts";
type Scores = ReturnType<typeof tally>;
export function weeklyRows(scores: Scores, episodes: Episode[], start: string) {
  const page = episodes.filter((e) => week(e.date) === start);
  return Object.keys(scores)
    .map((id) => {
      const s = scores[id];
      const weekly = s.lines.reduce((sum, l) => {
        const earned =
          l.round === "Weekly"
            ? l.label.endsWith(start)
            : l.round === "Series"
              ? page.some((e) =>
                  l.label === "Traitors removed" ? e.final : e.id === "1",
                )
              : page.some((e) => e.id === l.round);
        return sum + (earned ? l.value : 0);
      }, 0);
      return {
        id,
        weekly,
        total: s.total,
        played: s.n,
        avg: s.avg,
        detective: s.pre,
      };
    })
    .sort((a, b) => b.weekly - a.weekly || a.id.localeCompare(b.id));
}
export type CardRow =
  | [string, string]
  | { left: string; right: string; delta?: number; me?: boolean };
export type Card = {
  title: string;
  sub: string;
  rows: CardRow[];
  note: string;
  league?: string;
  highlight?: string;
};
export type EpisodePoint = {
  epId: string;
  label: string;
  epPts: number;
  total: number;
  rank: number;
  playerCount: number;
  hasTwist: boolean;
  twistLabel: string;
  isRefresh: boolean;
};
export function rankByScore(items: { id: string; score: number }[]) {
  const ranks = new Map<string, number>();
  for (const item of items) {
    let ahead = 0;
    for (const other of items) if (other.score > item.score) ahead++;
    ranks.set(item.id, 1 + ahead);
  }
  return ranks;
}
export function pickDisplayRows<T extends { id: string }>(
  sorted: T[],
  viewerId: string,
  maxRows = 10,
) {
  if (sorted.length <= maxRows) return sorted;
  const top = sorted.slice(0, maxRows - 1);
  if (top.some((r) => r.id === viewerId)) return sorted.slice(0, maxRows);
  const mine = sorted.find((r) => r.id === viewerId);
  return mine ? [...top, mine] : sorted.slice(0, maxRows);
}
export function buildRecapCard(opts: {
  mode: "episode" | "week" | "series";
  scores: Scores;
  episodes: Episode[];
  players: string[];
  viewerId: string;
  leagueName: string;
  weekStart: string;
  formatCap: (id: string) => string;
  spoilerNote: string;
  demo?: boolean;
}): Card {
  const {
    mode,
    scores,
    episodes,
    players,
    viewerId,
    leagueName,
    weekStart,
    formatCap,
    spoilerNote,
    demo,
  } = opts;
  const ids = players.filter((id) => scores[id]);
  const scoredEps = episodes.filter((e) =>
    ids.some((id) => Object.hasOwn(scores[id].log, e.id)),
  );
  const lastEp = scoredEps[scoredEps.length - 1];
  const epLineSum = (id: string, epId: string) =>
    scores[id].lines
      .filter((l) => l.round === epId)
      .reduce((sum, l) => sum + l.value, 0);
  const seriesPtsForEp = (id: string, epId: string) => {
    const ep = episodes.find((x) => x.id === epId);
    if (!ep) return 0;
    return scores[id].lines
      .filter(
        (l) =>
          l.round === epId ||
          (l.round === "Series" &&
            (l.label === "Traitors removed" ? ep.final : ep.id === "1")),
      )
      .reduce((sum, l) => sum + l.value, 0);
  };
  const afterTotals = ids.map((id) => ({ id, score: scores[id].total }));
  const afterRanks = rankByScore(afterTotals);
  const beforeLastRanks = lastEp
    ? rankByScore(
        ids.map((id) => ({
          id,
          score: scores[id].total - seriesPtsForEp(id, lastEp.id),
        })),
      )
    : new Map<string, number>();

  const makeHighlight = (
    gainById: (id: string) => number,
    prevRanks: Map<string, number>,
    curRanks: Map<string, number>,
    hasPrev: boolean,
  ) => {
    const bits: string[] = [];
    if (ids.length) {
      const topScore = Math.max(...ids.map(gainById));
      if (topScore > 0) {
        const winners = ids.filter((id) => gainById(id) === topScore);
        const label =
          winners.length > 2
            ? winners.slice(0, 2).map(formatCap).join(", ") + " +"
            : winners.map(formatCap).join(" & ");
        bits.push(`Top scorer: ${label} (+${topScore} pts)`);
      }
      if (hasPrev && ids.length > 1) {
        const rises = ids.map((id) => ({
          id,
          rise: (prevRanks.get(id) || 1) - (curRanks.get(id) || 1),
        }));
        const bestRise = Math.max(...rises.map((x) => x.rise));
        if (bestRise > 0) {
          const risers = rises.filter((x) => x.rise === bestRise);
          const label =
            risers.length > 2
              ? risers.slice(0, 2).map((x) => formatCap(x.id)).join(", ") + " +"
              : risers.map((x) => formatCap(x.id)).join(" & ");
          bits.push(`Top riser: ${label} (▲${bestRise})`);
        }
      }
    }
    return bits.join("  ·  ");
  };

  let title = "Standings";
  let sub = leagueName;
  let highlight = "";
  let rows: CardRow[] = [];

  if (mode === "episode" && lastEp) {
    const epItems = ids
      .map((id) => ({
        id,
        pts: seriesPtsForEp(id, lastEp.id),
        epOnly: epLineSum(id, lastEp.id),
        total: scores[id].total,
        rank: afterRanks.get(id) || 1,
        delta:
          scoredEps.length > 1
            ? (beforeLastRanks.get(id) || 1) - (afterRanks.get(id) || 1)
            : 0,
      }))
      .sort((a, b) => b.pts - a.pts || b.total - a.total || a.id.localeCompare(b.id));
    const display = pickDisplayRows(epItems, viewerId, 10);
    title = `Episode ${lastEp.id} recap`;
    sub = `${leagueName} · Episode points & overall rank move`;
    highlight = makeHighlight(
      (id) => seriesPtsForEp(id, lastEp.id),
      beforeLastRanks,
      afterRanks,
      scoredEps.length > 1,
    );
    rows = display.map((r) => ({
      left: `${r.rank}.  ${formatCap(r.id)}${r.id === viewerId ? " (You)" : ""}`,
      right: `${r.pts > 0 ? "+" : ""}${r.pts} pts`,
      delta: r.delta,
      me: r.id === viewerId,
    }));
  } else if (mode === "week") {
    const wRows = weeklyRows(scores, episodes, weekStart).filter((x) =>
      ids.includes(x.id),
    );
    const prevWeekRanks = rankByScore(
      wRows.map((x) => ({ id: x.id, score: x.total - x.weekly })),
    );
    const curWeekRanks = rankByScore(
      wRows.map((x) => ({ id: x.id, score: x.total })),
    );
    const hasEarlier = wRows.some((x) => x.total !== x.weekly);
    const fmt = (n: number) =>
      new Date(Date.parse(weekStart) + n * 86400000).toLocaleDateString(
        "en-GB",
        { day: "numeric", month: "short", timeZone: "Europe/London" },
      );
    const display = pickDisplayRows(wRows, viewerId, 10);
    title = "Weekly standings";
    sub = `${fmt(0)} to ${fmt(6)} · League points earned`;
    highlight = makeHighlight(
      (id) => wRows.find((x) => x.id === id)?.weekly || 0,
      prevWeekRanks,
      curWeekRanks,
      hasEarlier,
    );
    rows = display.map((x) => ({
      left: `${1 + wRows.filter((y) => y.weekly > x.weekly).length}.  ${formatCap(x.id)}${x.id === viewerId ? " (You)" : ""}`,
      right: `${x.weekly > 0 ? "+" : ""}${x.weekly} pts`,
      delta: hasEarlier
        ? (prevWeekRanks.get(x.id) || 1) - (curWeekRanks.get(x.id) || 1)
        : 0,
      me: x.id === viewerId,
    }));
  } else {
    const seriesItems = ids
      .map((id) => ({
        id,
        total: scores[id].total,
        avg: scores[id].avg,
        rank: afterRanks.get(id) || 1,
        delta:
          lastEp && scoredEps.length > 1
            ? (beforeLastRanks.get(id) || 1) - (afterRanks.get(id) || 1)
            : 0,
      }))
      .sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
    const display = pickDisplayRows(seriesItems, viewerId, 10);
    title = lastEp ? `Standings · Ep ${lastEp.id}` : "Series standings";
    sub = `${leagueName} · ${ids.length} player${ids.length === 1 ? "" : "s"}`;
    highlight = lastEp
      ? makeHighlight(
          (id) => seriesPtsForEp(id, lastEp.id),
          beforeLastRanks,
          afterRanks,
          scoredEps.length > 1,
        )
      : "";
    rows = display.map((r) => ({
      left: `${r.rank}.  ${formatCap(r.id)}${r.id === viewerId ? " (You)" : ""}`,
      right: `${r.total} pts`,
      delta: r.delta,
      me: r.id === viewerId,
    }));
  }

  return {
    league: leagueName,
    title,
    sub,
    highlight: highlight || undefined,
    rows,
    note: demo ? "Rehearsal · fictional league" : spoilerNote,
  };
}
export async function paint(card: Card, canvas: HTMLCanvasElement) {
  const pic = new Image();
  pic.src = "./table.svg";
  await Promise.all([pic.decode().catch(() => {}), document.fonts?.ready]);
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0f1d1c";
  ctx.fillRect(0, 0, 1080, 1350);
  if (pic.naturalWidth) ctx.drawImage(pic, 420, 96, 240, 240);
  ctx.strokeStyle = "#55716c";
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, 1012, 1282);
  const gold = "#d9c59c",
    ivory = "#ece7dc",
    sage = "#7eb899",
    coral = "#d98276";
  function label(
    word: string,
    x: number,
    y: number,
    size: number,
    align: CanvasTextAlign = "center",
    color = gold,
    font = "Bodoni Moda, Georgia",
    max = 900,
  ) {
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.font = "600 " + size + "px " + font;
    ctx.shadowColor = "#0f1d1c";
    ctx.shadowBlur = 10;
    ctx.fillText(word, x, y, max);
    ctx.shadowBlur = 0;
  }
  label(
    card.league ? "Trust No One · " + card.league : "Trust No One",
    540,
    80,
    34,
  );
  label(card.title, 540, 396, 66, "center", ivory);
  label(card.sub, 540, 448, 28, "center", gold, "Figtree, Arial");
  let listTop = 486;
  if (card.highlight) {
    ctx.fillStyle = "#203936";
    ctx.fillRect(90, 474, 900, 56);
    ctx.strokeStyle = "#6e6147";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(90, 474, 900, 56);
    label(card.highlight, 540, 511, 24, "center", gold, "Figtree, Arial", 860);
    listTop = 550;
  }
  const listHeight = 1216 - listTop;
  const rows = card.rows.length ? card.rows : [["No scored episodes yet", "—"] as [string, string]];
  const step = Math.min(110, listHeight / Math.max(1, rows.length));
  rows.forEach((raw, i) => {
    const row = Array.isArray(raw)
      ? { left: raw[0], right: raw[1], delta: undefined, me: false }
      : raw;
    const y = listTop + (listHeight - step * rows.length) / 2 + i * step;
    ctx.fillStyle = row.me ? "#2b4b47" : i === 0 ? "#1f3a36" : "#172e2b";
    ctx.fillRect(90, y, 900, step - 6);
    if (row.me) {
      ctx.strokeStyle = gold;
      ctx.lineWidth = 2;
      ctx.strokeRect(90, y, 900, step - 6);
    }
    const fontSize = Math.min(38, Math.max(24, Math.round(step * 0.42)));
    label(
      row.left,
      119,
      y + step * 0.62,
      fontSize,
      "left",
      ivory,
      "Figtree, Arial",
      540,
    );
    if (typeof row.delta === "number") {
      const dTxt =
        row.delta > 0 ? `▲${row.delta}` : row.delta < 0 ? `▼${Math.abs(row.delta)}` : "—";
      const dCol = row.delta > 0 ? sage : row.delta < 0 ? coral : "#8da29e";
      label(
        dTxt,
        742,
        y + step * 0.62,
        Math.max(20, fontSize - 8),
        "right",
        dCol,
        "Figtree, Arial",
        100,
      );
    }
    label(
      row.right,
      958,
      y + step * 0.62,
      Math.max(22, fontSize - 1),
      "right",
      gold,
      "Figtree, Arial",
      200,
    );
  });
  label(card.note, 540, 1268, 25, "center", "#b9ab8c", "Figtree, Arial", 940);
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(new File([blob], "trust-no-one.png", { type: "image/png" }))
          : reject(Error("Unable to render image.")),
      "image/png",
    ),
  );
}
export type ChartHit = { x: number; y: number; point: EpisodePoint; idx: number };
export function drawEpisodeChart(
  canvas: HTMLCanvasElement,
  points: EpisodePoint[],
  mode: "points" | "rank",
  selectedIdx = -1,
  width = 640,
  height = 280,
  dpr = Math.min(2, typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1),
): ChartHit[] {
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = "#0f1d1c",
    gridCol = "rgba(217,197,156,0.16)",
    gold = "#d9c59c",
    ivory = "#ece7dc",
    muted = "#9ab0ab",
    twistCol = "#e08e79";
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);
  if (!points.length) {
    ctx.fillStyle = muted;
    ctx.textAlign = "center";
    ctx.font = "500 15px Figtree, Arial";
    ctx.fillText("Your episode chart appears once Episode 1 is scored.", width / 2, height / 2);
    return [];
  }
  const padL = 48,
    padR = 24,
    padT = 30,
    padB = 46;
  const plotW = Math.max(40, width - padL - padR);
  const plotH = Math.max(40, height - padT - padB);
  const vals = points.map((p) => (mode === "points" ? p.total : p.rank));
  let minV = mode === "rank" ? 1 : Math.min(0, ...vals);
  let maxV =
    mode === "rank"
      ? Math.max(2, ...points.map((p) => Math.max(p.rank, p.playerCount)))
      : Math.max(20, ...vals);
  if (mode === "points" && maxV === minV) maxV = minV + 10;
  const xAt = (i: number) =>
    points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
  const yAt = (v: number) => {
    const ratio = (v - minV) / Math.max(1, maxV - minV);
    return mode === "rank" ? padT + ratio * plotH : padT + (1 - ratio) * plotH;
  };

  // Horizontal grid lines
  ctx.font = "500 12px Figtree, Arial";
  ctx.textAlign = "right";
  const ticks = mode === "rank" ? Math.min(5, maxV) : 4;
  for (let i = 0; i <= ticks; i++) {
    const v =
      mode === "rank"
        ? Math.round(minV + (i / Math.max(1, ticks)) * (maxV - minV))
        : Math.round(minV + (i / ticks) * (maxV - minV));
    const y = yAt(v);
    ctx.strokeStyle = gridCol;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, y);
    ctx.lineTo(width - padR, y);
    ctx.stroke();
    ctx.fillStyle = muted;
    ctx.fillText(mode === "rank" ? `#${v}` : String(v), padL - 8, y + 4);
  }

  // Chip-refresh vertical guides
  points.forEach((p, i) => {
    if (!p.isRefresh) return;
    const x = xAt(i);
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(217,197,156,0.45)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, padT - 6);
    ctx.lineTo(x, padT + plotH);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = gold;
    ctx.textAlign = "center";
    ctx.font = "600 10px Figtree, Arial";
    ctx.fillText("Chips", x, padT - 12);
  });

  const hits: ChartHit[] = points.map((point, idx) => ({
    x: xAt(idx),
    y: yAt(mode === "points" ? point.total : point.rank),
    point,
    idx,
  }));

  // Area fill (points mode only)
  if (mode === "points" && hits.length > 1) {
    const base = yAt(Math.min(0, minV) === 0 ? 0 : minV);
    const grad = ctx.createLinearGradient(0, padT, 0, padT + plotH);
    grad.addColorStop(0, "rgba(217,197,156,0.28)");
    grad.addColorStop(1, "rgba(217,197,156,0.01)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(hits[0].x, base);
    for (const h of hits) ctx.lineTo(h.x, h.y);
    ctx.lineTo(hits[hits.length - 1].x, base);
    ctx.closePath();
    ctx.fill();
  }

  // Main line
  ctx.strokeStyle = gold;
  ctx.lineWidth = 3;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  hits.forEach((h, i) => (i ? ctx.lineTo(h.x, h.y) : ctx.moveTo(h.x, h.y)));
  ctx.stroke();

  // Points & x-axis labels
  ctx.textAlign = "center";
  hits.forEach((h, i) => {
    const active = i === selectedIdx;
    if (h.point.hasTwist) {
      ctx.fillStyle = twistCol;
      ctx.beginPath();
      ctx.moveTo(h.x, h.y - (active ? 11 : 8));
      ctx.lineTo(h.x + (active ? 11 : 8), h.y);
      ctx.lineTo(h.x, h.y + (active ? 11 : 8));
      ctx.lineTo(h.x - (active ? 11 : 8), h.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = active ? ivory : gold;
    ctx.beginPath();
    ctx.arc(h.x, h.y, active ? 6 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = bg;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = active ? ivory : muted;
    ctx.font = (active ? "700 " : "500 ") + "12px Figtree, Arial";
    const skip = points.length > 10 && i % 2 === 1 && !active && i !== points.length - 1;
    if (!skip) ctx.fillText(`E${h.point.epId}`, h.x, padT + plotH + 22);
    if (points.length === 1) {
      ctx.fillStyle = ivory;
      ctx.font = "600 13px Figtree, Arial";
      ctx.fillText(
        mode === "points" ? `${h.point.total} pts` : `#${h.point.rank}`,
        h.x,
        Math.max(padT + 14, h.y - 16),
      );
    }
  });

  // Compact legend
  ctx.textAlign = "left";
  ctx.font = "500 11px Figtree, Arial";
  ctx.fillStyle = twistCol;
  ctx.fillText("◆ Twist revealed", padL, height - 8);
  ctx.fillStyle = gold;
  ctx.fillText("┊ Chip refresh", padL + 115, height - 8);
  return hits;
}
export async function exportChartPng(opts: {
  points: EpisodePoint[];
  mode: "points" | "rank";
  leagueName: string;
  playerName: string;
  note: string;
  canvas: HTMLCanvasElement;
}) {
  await document.fonts?.ready;
  const { points, mode, leagueName, playerName, note, canvas } = opts;
  canvas.width = 1080;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#0f1d1c";
  ctx.fillRect(0, 0, 1080, 1080);
  ctx.strokeStyle = "#55716c";
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, 1012, 1012);
  const gold = "#d9c59c",
    ivory = "#ece7dc";
  ctx.textAlign = "center";
  ctx.fillStyle = gold;
  ctx.font = "600 32px Bodoni Moda, Georgia";
  ctx.fillText("Trust No One · " + leagueName, 540, 104, 920);
  ctx.fillStyle = ivory;
  ctx.font = "600 58px Bodoni Moda, Georgia";
  ctx.fillText(
    `${playerName} · ${mode === "points" ? "Points progress" : "Rank history"}`,
    540,
    182,
    920,
  );
  const off = document.createElement("canvas");
  drawEpisodeChart(off, points, mode, points.length - 1, 900, 560, 1);
  ctx.drawImage(off, 90, 240, 900, 560);
  const last = points[points.length - 1];
  if (last) {
    ctx.fillStyle = gold;
    ctx.font = "600 34px Figtree, Arial";
    ctx.fillText(
      `After Ep ${last.epId}: ${last.total} pts · Rank #${last.rank} of ${last.playerCount}`,
      540,
      880,
      920,
    );
  }
  ctx.fillStyle = "#b9ab8c";
  ctx.font = "500 24px Figtree, Arial";
  ctx.fillText(note, 540, 996, 940);
  return new Promise<File>((resolve, reject) =>
    canvas.toBlob(
      (blob) =>
        blob
          ? resolve(
              new File([blob], "trust-no-one-chart.png", { type: "image/png" }),
            )
          : reject(Error("Unable to render image.")),
      "image/png",
    ),
  );
}
export function download(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
