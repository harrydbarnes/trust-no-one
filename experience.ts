import { day, week, opening, bestDays } from "./engine.ts";
export interface AskOptions {
  title?: string;
  rows?: Array<{ label: string; value: string }>;
  confirmLabel?: string;
}
export function ask(message: string, options?: AskOptions): Promise<boolean> {
  const d = document.createElement("dialog");
  d.className = "decision";
  d.setAttribute("closedby", "any");
  d.setAttribute("aria-label", "Confirm decision");
  d.innerHTML =
    '<form method="dialog"><h2></h2><p></p><dl class="decisionList" hidden></dl><div class="row"><button autofocus value="cancel">Cancel</button><button class="primary" value="yes"></button></div></form>';
  d.querySelector("h2")!.textContent = options?.title || "Are you sure?";
  d.querySelector("p")!.textContent = message;
  d.querySelector<HTMLButtonElement>('button[value="yes"]')!.textContent =
    options?.confirmLabel || "Confirm";
  const list = d.querySelector<HTMLDListElement>(".decisionList")!;
  if (options?.rows?.length) {
    for (const row of options.rows) {
      const div = document.createElement("div");
      const dt = document.createElement("dt");
      dt.textContent = row.label;
      const dd = document.createElement("dd");
      dd.textContent = row.value;
      div.append(dt, dd);
      list.append(div);
    }
    list.hidden = false;
  }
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
export function askTarget(
  chipName: string,
  banName: string,
  killName: string,
): Promise<"ban" | "kill" | null> {
  const d = document.createElement("dialog");
  d.className = "decision decisionTarget";
  d.setAttribute("closedby", "any");
  d.setAttribute("aria-label", `Choose target for ${chipName}`);
  const form = document.createElement("form");
  form.method = "dialog";
  const h2 = document.createElement("h2");
  h2.textContent = `Apply ${chipName} to…`;
  const p = document.createElement("p");
  p.textContent = `Which prediction should your ${chipName} apply to this episode?`;
  const choices = document.createElement("div");
  choices.className = "decisionChoices";
  choices.setAttribute("role", "group");
  choices.setAttribute("aria-label", `${chipName} target`);
  let selected: "ban" | "kill" | null = null;
  const choiceButtons: HTMLButtonElement[] = [];
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "primary";
  nextBtn.textContent = "Next";
  nextBtn.disabled = true;
  const mkChoice = (val: "ban" | "kill", label: string, pick: string) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.targetVal = val;
    b.className = "decisionChoice";
    b.setAttribute("aria-pressed", "false");
    const title = document.createElement("strong");
    title.textContent = label;
    b.append(title);
    if (pick) {
      const sub = document.createElement("small");
      sub.textContent = pick;
      b.append(sub);
    }
    b.addEventListener("click", () => {
      selected = val;
      for (const btn of choiceButtons) {
        const on = btn.dataset.targetVal === val;
        btn.classList.toggle("selected", on);
        btn.setAttribute("aria-pressed", String(on));
      }
      nextBtn.disabled = false;
    });
    choiceButtons.push(b);
    return b;
  };
  choices.append(
    mkChoice("ban", "Banishment", banName),
    mkChoice("kill", "Murder", killName),
  );
  const actions = document.createElement("div");
  actions.className = "row decisionActions";
  const back = document.createElement("button");
  back.type = "submit";
  back.value = "back";
  back.textContent = "Back";
  nextBtn.addEventListener("click", () => {
    if (!selected) return;
    d.close(selected);
  });
  actions.append(back, nextBtn);
  form.append(h2, p, choices, actions);
  d.append(form);
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    d.addEventListener("click", (event) => {
      if (event.target !== d) return;
      const rect = d.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) d.close("back");
    });
  }
  document.body.append(d);
  return new Promise((resolve) => {
    d.onclose = () => {
      const val = d.returnValue;
      d.remove();
      resolve(val === "ban" || val === "kill" ? val : null);
    };
    d.showModal();
  });
}
export function trials(rows: any[], id: string, now: number, closed: boolean) {
  const today = day(now);
  const start = week(today);
  if (closed || today < opening) return "";
  const totals = new Map<string, Record<string, number>>();
  for (const row of rows) {
    if (row.date < opening || row.date < start || row.date > today) continue;
    const days = totals.get(row.id) || {};
    days[row.date] = (days[row.date] || 0) + row.points;
    totals.set(row.id, days);
  }
  const mine = totals.get(id);
  if (!mine) return "";
  const scores = Array.from(totals.values(), days => bestDays(days));
  const points = bestDays(mine);
  const rank = 1 + scores.filter(score => score > points).length;
  return `<section class="panel trialWeek">
    <h2>This week</h2>
    <div class="streak">
      <div><strong>#${rank}</strong>League rank</div>
      <div><strong>${points}</strong>Game points</div>
      <div><strong>${Math.max(...Object.values(mine))}/40</strong>Best day</div>
    </div>
    <p><strong>Games Champion</strong> · Your best five days each week count towards this separate trophy.</p>
  </section>`;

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

export async function exportCard(canvas: HTMLCanvasElement, filename: string, title: string) {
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
