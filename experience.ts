import { day, week, opening, bestDays } from "./engine.ts";
export function ask(message: string): Promise<boolean> {
  const d = document.createElement("dialog");
  d.className = "decision";
  d.setAttribute("closedby", "any");
  d.setAttribute("aria-label", "Confirm decision");
  d.innerHTML =
    '<form method="dialog"><h2>Are you sure?</h2><p></p><div class="row"><button autofocus value="cancel">Cancel</button><button class="primary" value="yes">Confirm</button></div></form>';
  d.querySelector("p")!.textContent = message;
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    d.addEventListener("click", (event) => {
      if (event.target !== d) return;
      const rect = d.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) d.close("cancel");
    });
  }
  document.body.append(d);
  return new Promise((resolve) => {
    d.onclose = () => {
      d.remove();
      resolve(d.returnValue === "yes");
    };
    d.showModal();
  });
}
export function trials(rows: any[], id: string, now: number, closed: boolean) {
  const today = day(now),
    start = week(today),
    yesterday = day(now - 86400000);
  const periods: Record<string, Record<string, number>> = {};
  const daily = new Map<string, Record<string, number>>();
  const mine: Record<string, number> = {};
  for (const g of rows) {
    if (g.date > today) continue;
    if (g.id === id) mine[g.date] = (mine[g.date] || 0) + g.points;
    for (const period of [
      "day" + g.date,
      ...(g.date >= opening ? [week(g.date)] : []),
    ]) {
      const board = (periods[period] ??= Object.create(null));
      if (period.startsWith("day")) board[g.id] = (board[g.id] || 0) + g.points;
      else {
        const key = period + ":" + g.id,
          days = daily.get(key) || {};
        days[g.date] = (days[g.date] || 0) + g.points;
        daily.set(key, days);
        board[g.id] = bestDays(days);
      }
    }
  }
  const leaders = (key: string, label: string) => {
    const board = periods[key] || {},
      best = Math.max(0, ...Object.values<number>(board));
    const winners = Object.keys(board).filter(
      (k) => board[k] === best && /^[a-z0-9_-]+$/i.test(k),
    );
    return best && winners.length
      ? "<p>" + label + " · " + winners.join(", ") + " (" + best + ")</p>"
      : "";
  };
  const board = periods[start] || {},
    values = Object.values<number>(board),
    points = board[id] || 0;
  const gap = Math.max(0, ...values) - points;
  const prior = week(day(Date.parse(start) - 86400000));
  return (
    '<section class="panel trials"><strong>' +
    (today < opening || closed
      ? "Practice · Games Champion trophy"
      : "This week · #" +
        (1 + values.filter((v) => v > points).length) +
        (gap ? " · " + gap + " behind" : " · " + points + " game points")) +
    "</strong>" +
    "<p>Best day · " +
    Math.max(0, ...Object.values(mine)) +
    '/40 · New games in <span id="midnight"></span></p>' +
    leaders("day" + yesterday, "Yesterday’s winners") +
    leaders(prior, "Last week’s leaders") +
    "<p>Best five days count each week, or all days in a shorter week. Daily games compete for the separate Games Champion trophy and do not affect league standings.</p>" +
    "</section>"
  );
}
export async function saveCard(
  title: string,
  lines: string[],
  filename: string,
) {
  await document.fonts?.ready;
  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = 1080;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#0f1d1c";
  c.fillRect(0, 0, 1080, 1080);
  c.strokeStyle = "#55716c";
  c.lineWidth = 2;
  c.strokeRect(36, 36, 1008, 1008);
  c.textAlign = "center";
  c.fillStyle = "#d9c59c";
  c.font = '600 40px "Bodoni Moda", Georgia, serif';
  c.fillText("Trust No One", 540, 170);
  c.fillStyle = "#ece7dc";
  c.font = '600 66px "Bodoni Moda", Georgia, serif';
  c.fillText(title, 540, 300, 920);
  c.font = "500 40px Figtree, Arial, sans-serif";
  lines.forEach((line, i) => {
    c.fillStyle = i === lines.length - 1 ? "#d9c59c" : "#ece7dc";
    c.fillText(line, 540, 430 + i * 86, 910);
  });
  return exportCard(canvas, filename, "Trust No One · " + title);
}

export async function saveInvitation(league: string, sender: string) {
  const art = new Image();
  art.src = "./v2/cliff-share.jpg";
  await Promise.all([
    art.decode(),
    document.fonts?.load('600 72px "Bodoni Moda"').catch(() => []),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  canvas.height = 900;
  const c = canvas.getContext("2d")!;
  c.fillStyle = "#060e12";
  c.fillRect(0, 0, 1200, 900);
  c.drawImage(art, 0, 270);
  const mist = c.createLinearGradient(0, 270, 0, 385);
  mist.addColorStop(0, "#060e12");
  mist.addColorStop(1, "rgba(6,14,18,0)");
  c.fillStyle = mist;
  c.fillRect(0, 270, 1200, 115);
  c.textAlign = "center";
  c.fillStyle = "#e6c486";
  c.font = "bold 26px Georgia, serif";
  c.fillText("A  P R I V A T E   I N V I T A T I O N", 600, 79);
  c.fillStyle = "#f9ebce";
  let size = 76;
  do {
    c.font = '600 ' + size-- + 'px "Bodoni Moda", Georgia, serif';
  } while (c.measureText(league).width > 1070 && size > 43);
  const chars = Array.from(league);
  if (c.measureText(league).width > 1070) {
    let cut = Math.ceil(chars.length / 2);
    const gap = chars.findIndex((ch,i) => i >= cut - 4 && i <= cut + 4 && ch === " ");
    if (gap > 0) cut = gap;
    c.fillText(chars.slice(0, cut).join("").trim(), 600, 147, 1070);
    c.fillText(chars.slice(cut).join("").trim(), 600, 202, 1070);
  } else {
    c.fillText(league, 600, 184, 1070);
  }
  c.font = "italic 38px Georgia, serif";
  c.fillText("From " + sender, 600, 264, 1000);
  return exportCard(canvas, "private-invitation", "An invitation has arrived");
}

async function exportCard(canvas: HTMLCanvasElement, filename: string, title: string) {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/png"),
  );
  if (blob) {
    const file = new File([blob], filename + ".png", { type: "image/png" });
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title,
        });
        return;
      } catch (err: any) {
        if (err?.name === "AbortError") return;
      }
    }
    const a = document.createElement("a");
    a.download = file.name;
    a.href = URL.createObjectURL(file);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return;
  }
  const a = document.createElement("a");
  a.download = filename + ".png";
  a.href = canvas.toDataURL();
  a.click();
}
