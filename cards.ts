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
        bonus: s.bonus,
      };
    })
    .sort((a, b) => b.weekly - a.weekly || a.id.localeCompare(b.id));
}
export type Card = {
  title: string;
  sub: string;
  rows: [string, string][];
  note: string;
};
export async function paint(card: Card, canvas: HTMLCanvasElement) {
  const pic = new Image();
  pic.src = "./invite-card.jpg";
  await Promise.all([pic.decode().catch(() => {}), document.fonts?.ready]);
  canvas.width = 1080;
  canvas.height = 1350;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#190d16";
  ctx.fillRect(0, 0, 1080, 1350);
  if (pic.naturalWidth)
    ctx.drawImage(
      pic,
      0,
      0,
      1080,
      (1080 * pic.naturalHeight) / pic.naturalWidth,
    );
  let g = ctx.createLinearGradient(0, 0, 0, 1350);
  g.addColorStop(0, "#11091266");
  g.addColorStop(0.13, "#160c170e");
  g.addColorStop(0.37, "#1c0d16");
  g.addColorStop(1, "#340f1c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1080, 1350);
  ctx.strokeStyle = "#dcaf70";
  ctx.lineWidth = 2;
  ctx.strokeRect(34, 34, 1012, 1282);
  ctx.strokeStyle = "#986340";
  ctx.strokeRect(44, 44, 992, 1262);
  const gold = "#f2cd91",
    ivory = "#fff2df";
  function label(
    word: string,
    x: number,
    y: number,
    size: number,
    align: CanvasTextAlign = "center",
    color = gold,
    font = "Cinzel, Georgia",
    max = 900,
  ) {
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.font = "600 " + size + "px " + font;
    ctx.shadowColor = "#10070d";
    ctx.shadowBlur = 10;
    ctx.fillText(word, x, y, max);
    ctx.shadowBlur = 0;
  }
  label("◆    TRUST NO ONE    ◆", 540, 107, 37);
  label(card.title, 540, 408, 77, "center", ivory);
  label(card.sub, 540, 466, 34, "center", gold, "Cabin, Arial");
  const step = Math.min(121, 675 / Math.max(1, card.rows.length));
  card.rows.forEach(([left, right], i) => {
    const y = 520 + (675 - step * card.rows.length) / 2 + i * step;
    ctx.fillStyle = i === 0 ? "#85402c99" : "#2e1721";
    ctx.fillRect(90, y, 900, step - 7);
    label(left, 119, y + step * 0.64, 40, "left", ivory, "Cabin, Arial", 610);
    label(right, 958, y + step * 0.64, 39, "right", gold, "Cabin, Arial", 225);
  });
  label(card.note, 540, 1260, 29, "center", gold, "Cabin, Arial");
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
export function download(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
