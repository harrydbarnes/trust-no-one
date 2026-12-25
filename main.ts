import { paint, download, weeklyRows, type Card } from "./cards";
import { week } from "./engine";
import { proposals, readDraft, type Feed } from "./monitor";
import {
  chips,
  day,
  key,
  lock,
  refund,
  tally,
  type Episode,
  type PickRow,
  type Result,
} from "./engine";
import { games, play } from "./games";
import { sfx } from "./music";
type State = {
  id: string;
  admin: boolean;
  seen: number;
  code: string;
  eps: Episode[];
  cast: string[];
  players: string[];
  late: string[];
  ps: Record<string, Record<string, PickRow>>;
  rs: Record<string, Result>;
  games: any[];
  clock: number;
};
const seed = ["01", "02", "06", "07", "08"].map((d, i) => ({
  date: "2027-01-" + d,
  id: String(i + 1),
  final: false,
  closed: false,
}));
const fake =
  "Ada Bea Cal Dion Esme Finn Gus Hope Ivan Joy Kit Lou Max Nell Oscar Pip Quinn Ruby Sam Tess".split(
    " ",
  );
const blank = (): State => ({
  id: "",
  admin: false,
  seen: 0,
  code: "",
  eps: [],
  cast: [],
  players: [],
  late: [],
  ps: {},
  rs: {},
  games: [],
  clock: Date.UTC(2026, 11, 30, 12),
});
const demo =
  location.search.includes("rehearse") || location.protocol === "file:";
let s: State = demo
  ? JSON.parse(localStorage.rehearsal || "null") || {
      ...blank(),
      admin: true,
      eps: [
        ...seed,
        { date: "2027-01-09", id: "6", closed: false, final: false },
        { date: "2027-01-10", id: "7", closed: false, final: true },
      ],
      cast: fake,
      players: ["ivy", "luke", "rose", "ted"],
    }
  : blank();
let cloud: typeof import("./cloud") | undefined;
let page = "Picks",
  attempts = 0,
  entry = "",
  directory: Record<string, any> = {},
  busy = false;
const [code, resetName, resetSecret] = (
  location.hash.slice(1) ||
  localStorage.invite ||
  ""
).split(".");
let recovering = !!(
  resetSecret &&
  /^[a-z0-9_-]{1,20}$/.test(resetName) &&
  /^[a-f0-9-]{36}$/.test(resetSecret)
);
if (recovering) entry = resetName;
let recoveryLink = "",
  recoveryName = "";
const app = document.querySelector<HTMLElement>("#app")!;
const now = () => (demo ? s.clock : Date.now());
const aired = () => s.eps.filter((e) => lock(e) <= now()).length;
const next = () => s.eps[s.seen];
const sealed = () => s.seen < aired();
const esc = (v: any) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const btn = (action: string, title: string, cls = "") =>
  `<button type="button" data-act="${esc(action)}" class="${cls}">${esc(title)}</button>`;
const submit = (title: string) => `<button class="primary">${title}</button>`;
const input = (name: string, title: string, value: any = "", opts = "") =>
  `<label>${esc(title)}<input name="${name}" value="${esc(value)}" ${opts}></label>`;
const sel = (
  name: string,
  title: string,
  options: string[],
  value = "",
  required = false,
) =>
  `<label>${esc(title)}<select name="${name}" ${required ? "required" : ""}><option value="">${required ? "Choose…" : "None"}</option>${options.map((x) => `<option ${x === value ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
const panel = (body: string) => '<section class="panel">' + body + "</section>";
const hero = (label: string, title: string, compact = true) =>
  `<div class="hero ${compact ? "compact" : ""}"><div class="eyebrow">${label}</div><h1>${title}</h1></div>`;
const badge = (name: string) =>
  '<span class="badge">' +
  esc(name[0]?.toUpperCase()) +
  "</span>" +
  esc(name.charAt(0).toUpperCase() + name.slice(1));
const time = (e: Episode) =>
  new Date(lock(e)).toLocaleString("en-GB", {
    timeZone: "Europe/London",
    weekday: "short",
    day: "numeric",
    month: "short",
  }) + " · 8pm UK";
const split = (v: string) => [
  ...new Set(
    v
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
let timer: any;
function toast(msg: string) {
  let box = document.getElementById("toast")!;
  box.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => (box.textContent = ""), 4000);
}
async function run(fn: () => Promise<any>) {
  if (busy) {
    toast("Still saving or loading. Please try again in a moment.");
    return;
  }
  busy = true;
  try {
    await fn();
  } catch (err: any) {
    console.error(err);
    toast(
      err.code?.includes("auth/")
        ? "Sign-in failed. Check your PIN or try again later."
        : err.code
          ? "Could not save or load. Check the deadline, connection and permissions."
          : err.message,
    );
  } finally {
    busy = false;
  }
}
let opened = demo || recovering || !!localStorage.castleOpened;
function join() {
  if (!opened && cloud && localStorage.invite) {
    return `<section class="summons"><div class="mist"></div><div class="letterbox"><div class="eyebrow">The Traitors UK · Series 5</div><h1>Trust No One</h1><p>Join our predictions league. Watch the new series on BBC One and guess who gets banished or murdered each episode.</p><button class="wax" type="button" data-act="openGate" aria-label="Break the seal">♜</button><div class="eyebrow">Break the seal</div></div></section>
 <div class="join">${btn("openGate", "Open invitation", "quiet")} ${btn("demo", "Try a rehearsal", "quiet")}</div>`;
  }

  let returning = !recovering && directory[entry]?.login;
  const inApp =
    !demo &&
    /FBAN|FBAV|Instagram|WhatsApp|Messenger|Line\//i.test(navigator.userAgent);
  return (
    hero(
      demo ? "Rehearsal · fictional cast" : "The Traitors UK · Series 5",
      "Trust No One",
      false,
    ) +
    `<div class="join">${panel(
      !demo &&
        (!cloud ||
          (!localStorage.invite && !Object.keys(directory).length && !s.id))
        ? "<h2>The gates are closed</h2><p>Open your private invitation to join the predictions league for the new series on BBC One.</p>"
        : `${inApp ? '<div class="inAppNote"><strong>Opened inside an app?</strong> Tap the menu (⋯) and choose <strong>Open in Safari or Chrome</strong> so you stay signed in.</div>' : ""}<h2>${recovering ? "Reset your PIN" : returning ? "Welcome back" : "Enter the castle"}</h2><p>${returning ? "Your seat is waiting." : "Watch along on BBC One and predict what happens each episode. Bragging rights only."}</p>
 ${!recovering && !returning ? btn("help", "How does it work?", "quiet") : ""}
 <div class="chips">${(recovering ? [] : Object.keys(directory))
   .map((i) => btn("name:" + i, i, entry === i ? "active" : ""))
   .join("")}</div>
 <form id="join" method="post">${input("id", "Display name", entry, 'required pattern="[A-Za-z0-9_\\-]{1,20}" maxlength="20" autocomplete="username" ' + (entry ? "readonly" : ""))}
 ${demo ? "" : input("pin", returning ? "Your game PIN" : "Choose a PIN · 4 to 6 digits", "", 'required type="password" inputmode="numeric" enterkeyhint="done" pattern="[0-9]*" minlength="4" maxlength="6" autocomplete="' + (returning ? "current-password" : "new-password") + '"')}
 ${demo ? "" : '<small class="privacy">Use a PIN you don’t use anywhere else. Six digits are safer. Firebase Authentication checks your sign-in across devices. New PINs are converted into a password on your device first. Your host and other players can’t see your PIN. This browser keeps you signed in.</small>'}
 ${submit(recovering ? "Save new PIN" : returning ? "Return to the castle" : "Take my seat")}${entry && !recovering ? btn("name:", "Use another name", "quiet") : ""}</form>${demo ? "" : "<small>Forgotten your PIN? Ask the host for a private reset link. Opened from WhatsApp or Messenger? Open in Safari or Chrome to stay signed in.</small>"}`,
    )}
 ${demo ? btn("exit", "Leave rehearsal", "quiet") : btn("demo", "Try a rehearsal →", "quiet")}</div>`
  );
}
const visible = () => s.eps.slice(0, s.seen);
const scores = () =>
  tally(s.players, visible(), s.ps, s.rs, s.games, day(now()));
const remaining = () =>
  s.cast.filter(
    (x) =>
      !visible().some((e) => {
        let r = s.rs[e.id];
        return r && [...r.ban, ...r.kill, ...r.departed].includes(x);
      }),
  );
const empty = (): PickRow => ({
  ban: "",
  kill: "",
  extra: "",
  offer: "",
  chip: "",
  rival: "",
  target: "ban",
  original: [],
  count: "" as any,
  removed: "" as any,
  side: "Faithful",
  stake: 0,
  last: [],
});
const info = [
  "Double one pick. Lose 5 if wrong.",
  "Add a second name to one pick. Either earns 5.",
  "Triple both picks if both are right.",
  "Steal 5 if you call the banishment and your rival misses.",
  "Get either pick right to silence all except successful Chalices. Once per series.",
];
// Only the player's own form fields stay on this device. Never submit on restore.
type Draft = {
  fields: Record<string, string>;
  step: number;
  expires: number;
  base: string;
};
let editKey = "";
const draftKey = (e: Episode) =>
  "picks:" + (demo ? "demo:" : "live:") + s.id + ":" + e.id;
const drafts = new Map<string, Draft>();
function clearDraft(e: Episode) {
  const key = draftKey(e);
  drafts.delete(key);
  if (editKey === key) editKey = "";
  try {
    if (localStorage.getItem(key) !== null) localStorage.removeItem(key);
  } catch {}
}
function getDraft(e: Episode): Draft | undefined {
  const key = draftKey(e);
  let d = drafts.get(key);
  try {
    d ??= JSON.parse(localStorage.getItem(key) || "null");
  } catch {}
  if (!d) return;
  if (!d.fields || d.expires !== lock(e) || now() >= d.expires) {
    clearDraft(e);
    return;
  }
  return d;
}
// Firebase returns fields in a different order and includes the chip ledger token.
const basePicks = (e: Episode) =>
  JSON.stringify(s.ps[e.id]?.[s.id] || null, Object.keys(empty()));
function remember(form: HTMLFormElement) {
  const e = next();
  if (!e || sealed() || form.dataset.episode !== e.id) return;
  const key = draftKey(e);
  const d = {
    fields: Object.fromEntries(new FormData(form)) as Record<string, string>,
    step: Number(form.dataset.step || 0),
    expires: lock(e),
    base: form.dataset.base!,
  };
  try {
    localStorage.setItem(key, JSON.stringify(d));
    drafts.delete(key);
    form.dataset.storage = "device";
  } catch {
    drafts.set(key, d);
    form.dataset.storage = "tab";
  }
}
function restoreForm() {
  const form = app.querySelector<HTMLFormElement>("#picks");
  if (!form) return;
  const e = next(),
    d = getDraft(e);
  form.dataset.episode = e.id;
  form.dataset.base = basePicks(e);
  function fill(root: Element) {
    if (!d) return;
    for (const field of root.querySelectorAll<
      HTMLInputElement | HTMLSelectElement
    >("input, select")) {
      if (Object.hasOwn(d.fields, field.name))
        field.value = d.fields[field.name];
    }
  }
  fill(form);
  extras();
  const box = form.querySelector("#extras");
  if (box) fill(box);
  editing = !!d;
  if (d) {
    form.dataset.storage = drafts.has(draftKey(e)) ? "tab" : "device";
    if (d.base !== basePicks(e))
      toast("Your saved picks changed. Review this draft before updating.");
  }
  setupSteps(d?.step);
}
function summary(e: Episode, p: PickRow) {
  const row = (label: string, value: string) =>
    value
      ? '<div class="row line"><span>' +
        label +
        "</span><strong>" +
        esc(value) +
        "</strong></div>"
      : "";
  return panel(
    '<div class="eyebrow">Episode ' +
      e.id +
      " · Saved ✓</div>" +
      row("Banished", p.ban) +
      row("Murdered", e.closed ? "Closed" : p.kill) +
      row("Recruitment", p.offer) +
      (e.final
        ? row("All In", p.side + " · " + p.stake + " pts") +
          row("Prize winners", p.last.join(", "))
        : row("Chip", p.chip || "None") +
          row(
            "Applied to",
            ["Dagger", "Split Vote"].includes(p.chip) ? labels[p.target] : "",
          ) +
          row("Second pick", p.extra) +
          row("Rival", p.rival)) +
      (e.id !== "1" && !visible().some((a) => s.ps[a.id]?.[s.id])
        ? row("Traitors removed", String(p.removed))
        : "") +
      (e.id === "1"
        ? "<details><summary>Series predictions</summary>" +
          row("Originals", p.original.join(", ")) +
          row("Original count", String(p.count)) +
          row("Removed", String(p.removed)) +
          "</details>"
        : "") +
      btn("editPicks", "Edit picks", "primary"),
  );
}
function picks() {
  let e = next(),
    points = scores()[s.id].total;
  if (!e)
    return panel(
      s.eps.at(-1)?.final
        ? "<h2>The game is over</h2>" + btn("League", "See the ceremony")
        : "<h2>Awaiting the next air date</h2>",
    );
  let old = s.ps[e.id]?.[s.id],
    d = getDraft(e),
    p = old || empty(),
    cast = remaining();
  let used = visible()
    .filter((a) => {
      let x = s.ps[a.id]?.[s.id];
      return x?.chip && !refund(x, s.rs[a.id]);
    })
    .map((a) => key(a, s.ps[a.id][s.id].chip));
  return (
    hero(
      "Episode " +
        e.id +
        "　◆　" +
        (e.final ? "Final" : +e.id <= 5 ? "Round I" : "Round II"),
      d
        ? "Unsubmitted draft"
        : old
          ? editKey === draftKey(e)
            ? "Edit your picks"
            : "Your picks are in"
          : cast.length
            ? "Make your picks"
            : "The castle awaits",
    ) +
    (!localStorage[guideKey()]
      ? `<div class="introStrip"><span>New here? Pick who leaves before 8pm UK.</span><div class="row">${btn("help", "How it works", "quiet")}${btn("dismissIntro", "×", "quiet")}</div></div>`
      : "") +
    `<section class="deadline"><div class="row"><strong>Locks ${time(e)}</strong><span>${points} pts</span></div><div id="countdown" role="timer" aria-live="off"></div><details><summary>Episode schedule</summary>${s.eps.map((a) => '<div class="row"><span>Episode ' + a.id + "</span><span>" + time(a) + (lock(a) <= now() ? " · Locked" : "") + "</span></div>").join("")}${btn("ics", "Add to calendar (.ics)", "quiet")}</details></section>` +
    (old && !d && editKey !== draftKey(e)
      ? summary(e, old)
      : !cast.length
        ? panel(
            "<h2>Your seat is reserved</h2><p>The cast is still under wraps. Return when the names are announced.</p>" +
              "<small>Your first deadline is shown above.</small>",
          )
        : `
 <form id="picks">
 <div class="draftNote" ${d || old ? "" : "hidden"}><small>${old ? "Your submitted picks count until you update them." : "Only submitted picks count."}</small> ${btn("discardDraft", old ? "Return to saved picks" : "Discard draft", "quiet")}</div>
 ${e.id === "1" ? panel('<div class="eyebrow">Series predictions · once only</div><h2>Who can’t you trust?</h2><p>Choose three original Traitors, or add a fourth if you predict four. Each correct name earns 15 points. Find them all for another 15.</p><div class="grid">' + [0, 1, 2].map((i) => sel("o" + i, "Traitor " + (i + 1), cast, p.original[i], true)).join("") + sel("o3", "Fourth Traitor · only if you think there are four", cast, p.original[3]) + '</div><div class="grid">' + input("count", "Original Traitors · 15 pts", p.count, 'type="number" min="1" max="50" required') + input("removed", "Total Traitors removed · 40 pts, 20 if one out", p.removed, 'type="number" min="0" max="50" required') + "</div>") : ""}
 ${+e.id > 1 && !s.ps["1"]?.[s.id] && !visible().some((a) => s.ps[a.id]?.[s.id]) ? panel("<h2>Late arrival</h2>" + input("removed", "Total Traitors removed by the end · 20 pts, 10 if one out", p.removed, 'type="number" min="0" max="50" required')) : ""}
 ${panel('<div class="eyebrow">Episode ' + e.id + '</div><h2>Who leaves tonight?</h2><p>10 points each. A rare correct pick earns 5 extra.</p><details><summary>What counts as rare?</summary><p>Fewer than a quarter of players who submitted picks chose that name for the same outcome, or you were the only one in a round with at least three players.</p></details><div class="grid">' + sel("ban", "Banished", cast, p.ban, true) + (e.closed ? "<p>Murder pick closed</p>" : sel("kill", "Murdered", cast, p.kill, true)) + sel("offer", "Recruitment offer · optional, +20 or −5", cast, p.offer) + "</div>")}
 ${
   e.final
     ? panel(
         "<h2>Final wagers</h2><p>Back the winning side to gain your stake. Get it wrong and lose it. Stake zero to sit out. Prize winner picks are optional and scored separately.</p>" +
           sel(
             "side",
             "All In · winning side",
             ["Faithful", "Traitors"],
             p.side,
             true,
           ) +
           input(
             "stake",
             "Stake · up to " + Math.max(0, Math.min(points, 30)) + " points",
             p.stake,
             'type="number" required min="0" max="' +
               Math.max(0, Math.min(points, 30)) +
               '"',
           ) +
           "<p>Last Ones Standing · +20 per winner, −5 per miss</p>" +
           [0, 1]
             .map((i) =>
               sel("last" + i, "Prize winner " + (i + 1), cast, p.last[i]),
             )
             .join(""),
       )
     : panel(
         "<h2>Play a chip</h2><p>Save without a chip to keep it for later. Tap again to deselect. Standard chips refresh in episode 6.</p>" +
           sel(
             "chip",
             "Choose a chip",
             chips.filter(
               (c) =>
                 !used.includes(key(e, c)) &&
                 !(e.closed && c === chips[2]) &&
                 !(c === chips[3] && s.players.length < 2),
             ),
             p.chip,
           ) +
           '<div id="extras"></div>',
       )
 }
 <div class="savebar"><small id="picked"></small>${submit(old ? "Update picks" : "Save picks")}</div><p>You can edit until the lock. A void pick returns its chip.</p></form>`)
  );
}
// Keep all three panels mounted so going back preserves every field.
function setupSteps(resume = 0) {
  const form = app.querySelector<HTMLFormElement>("#picks");
  if (!form || next()?.id !== "1" || next().final) return;
  const panels = [...form.querySelectorAll<HTMLElement>(":scope > .panel")];
  const bar = form.querySelector<HTMLElement>(".savebar")!;
  const save = bar.querySelector("button")!;
  const saveText = save.textContent!;
  const steps = document.createElement("div");
  steps.className = "steps";
  steps.setAttribute("role", "group");
  steps.setAttribute("aria-label", "Episode one picks");
  const labels = ["Series", "Tonight", "Chip"];
  const back = document.createElement("button");
  back.type = "button";
  back.textContent = "Back";
  bar.insertBefore(back, save);
  form.prepend(steps);
  form.noValidate = true;
  let step = 0;
  const buttons = labels.map((name, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = i + 1 + " · " + name;
    button.onclick = () => move(i);
    steps.append(button);
    return button;
  });
  function show(i: number, focus = true) {
    step = i;
    form!.dataset.step = String(i);
    if (focus && editing) remember(form!);
    panels.forEach((panel, j) => {
      panel.hidden = j !== i;
      buttons[j].disabled = saveText !== "Update picks" && j > i + 1;
      if (j === i) buttons[j].setAttribute("aria-current", "step");
      else buttons[j].removeAttribute("aria-current");
    });
    back.hidden = !i;
    save.textContent =
      saveText === "Update picks" || i === 2
        ? saveText
        : "Next · " + labels[i + 1];
    countPicks();
    if (focus) {
      buttons[i].focus({ preventScroll: true });
      steps.scrollIntoView({ block: "start" });
    }
  }
  function move(i: number) {
    if (i > step) {
      const bad = panels[step].querySelector<
        HTMLInputElement | HTMLSelectElement
      >(":invalid");
      if (bad) return void bad.reportValidity();
      if (step === 0) {
        const data = new FormData(form!);
        const originals = ["o0", "o1", "o2", "o3"]
          .map((k) => data.get(k))
          .filter(Boolean);
        if (new Set(originals).size !== originals.length)
          return toast("Choose different original Traitors.");
        if (originals.length === 4 && Number(data.get("count")) !== 4)
          return toast("Choose a count of 4 or clear the fourth name.");
      }
    }
    if (i !== step) show(i);
  }
  back.onclick = () => move(step - 1);
  form.addEventListener("submit", (event) => {
    if (saveText === "Update picks" || step === 2) {
      const invalid = panels.findIndex((panel) =>
        panel.querySelector(":invalid"),
      );
      if (invalid >= 0 && invalid !== step) show(invalid);
      if (form.reportValidity()) return;
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    if (step < 2) move(step + 1);
  });
  show([1, 2].includes(resume) ? resume : 0, false);
}
function extras() {
  const box = document.getElementById("extras");
  if (!box) return;
  let e = next(),
    p = s.ps[e.id]?.[s.id] || empty(),
    c = (app.querySelector("[name=chip]") as HTMLSelectElement).value,
    k = chips.indexOf(c);
  const examples = [
    "A correct 10 becomes 20. A rare 15 becomes 30. A miss costs 5.",
    "Pick two different names for one outcome. Either hit earns 5, plus 5 if rare.",
    "Two standard hits score 60 instead of 20. One hit still scores normally.",
    "If you call the banishment and your chosen rival plays but misses it, 5 points move from them to you. Other players can also be right.",
    "Play once per series. Get either pick right and only successful Chalice players keep their episode points. Series points still count.",
  ];
  box.innerHTML =
    (k >= 0
      ? '<p class="example">' +
        examples[k] +
        " " +
        (k === 4
          ? "Returned if both outcomes are void."
          : k === 2
            ? "Returned if either outcome is void."
            : k === 3
              ? "Returned if there is no banishment."
              : "Returned if your chosen outcome is void.") +
        "</p>"
      : "") +
    ([0, 1].includes(k)
      ? sel(
          "target",
          "Apply to",
          e.closed ? ["ban"] : ["ban", "kill"],
          p.target,
          true,
        )
      : "") +
    (k === 1
      ? sel("extra", "Second name", remaining(), p.extra, true)
      : k === 3
        ? sel(
            "rival",
            "Your rival",
            s.players.filter((i) => i !== s.id),
            p.rival,
            true,
          )
        : "");
}
function seal() {
  let r = s.rs[next().id];
  return (
    '<div class="sealed">' +
    panel(`<div class="envelope"><div class="seal">♜</div></div><h1>Episode ${next().id} is sealed</h1><p>Catch up before opening the castle. Daily games are spoiler-free.</p>
 ${(r ? [...r.ban, ...r.kill, ...r.departed].length : cloud?.challenge()) && attempts < 2 ? '<form id="unlock">' + input("left", "Name someone who left in this episode", "", 'required autocomplete="off"') + submit("Break the seal") + "</form>" : '<button id="hold">Hold · I have watched it</button><p><small>Hold for one second</small></p>'}`) +
    (aired() - s.seen > 1 ? btn("catchup", "I’m fully caught up") : "") +
    btn("Games", "Play daily games") +
    "</div>"
  );
}
function ranking(field: string, title: string) {
  let all = scores();
  const tag = field === "total" ? "h1" : "h2";
  return panel(
    `<${tag}>` +
      title +
      `</${tag}>` +
      Object.keys(all)
        .sort((a, b) => (all[b] as any)[field] - (all[a] as any)[field])
        .map(
          (i, n) =>
            `<div class="row line"><span>${1 + Object.values(all).filter((o: any) => o[field] > (all[i] as any)[field]).length}.　${badge(i)}</span><strong>${(all[i] as any)[field]} pts ${field === "total" ? " · " + all[i].avg + " avg" : ""}</strong></div>`,
        )
        .join(""),
  );
}
function breakdown(lines: { round: string; label: string; value: number }[]) {
  return (
    lines
      .map(
        (x) =>
          '<div class="row line"><span><small>' +
          (/^\d+$/.test(x.round) ? "Ep " : "") +
          esc(x.round) +
          "</small>　" +
          esc(x.label) +
          "</span><strong>" +
          (x.value > 0 ? "+" : "") +
          x.value +
          "</strong></div>",
      )
      .join("") ||
    "<p>Each pick, chip and bonus will appear here when scored.</p>"
  );
}
let cardFile: File | undefined,
  cardTitle = "";
function sharing() {
  return panel(
    '<h3>Share the scores</h3><p>Preview a card before sharing. Only player names and scores appear, with no cast, picks or invite link.</p><div class="chips">' +
      btn("card:mine", "My scorecard") +
      btn("card:week", "This week") +
      btn("card:last", "Last week") +
      '</div><section id="preview" hidden><canvas aria-label="Scorecard preview"></canvas><div class="chips">' +
      btn("sendCard", "Share image", "primary") +
      btn("saveCard", "Save PNG") +
      btn("closeCard", "Close", "quiet") +
      "</div></section>",
  );
}
async function preview(which: string) {
  if (sealed() || page !== "League") return;
  const box = document.getElementById("preview")!,
    canvas = box.querySelector("canvas")!;
  cardFile = undefined;
  box.hidden = true;
  const all = scores(),
    mine = all[s.id],
    start = week(day(now() - (which === "last" ? 7 : 0) * 86400000));
  const rows = weeklyRows(all, visible(), start);
  const rank = 1 + rows.filter((x) => x.total > mine.total).length;
  let card: Card;
  if (which === "mine") {
    card = {
      title: cap(s.id),
      sub: "League rank " + rank + " of " + rows.length,
      rows: [
        ["League total", mine.total + " pts"],
        [
          "Episode picks",
          Object.values(mine.log).reduce((a, b) => a + b, 0) + " pts",
        ],
        ["Series predictions", mine.pre + " pts"],
        ["Weekly wins", mine.bonus + " pts"],
        ["Average per episode", String(mine.avg)],
        ["Daily games · this week", mine.weekly + " pts"],
      ],
      note: "Game scores count towards the league through weekly wins.",
    };
  } else {
    const fmt = (n: number) =>
      new Date(Date.parse(start) + n * 86400000).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        timeZone: "Europe/London",
      });
    const top = rows.slice(0, 8);
    if (!top.some((x) => x.id === s.id))
      top[7] = rows.find((x) => x.id === s.id)!;
    card = {
      title: "Weekly standings",
      sub: fmt(0) + " to " + fmt(6) + " · League points earned",
      rows: top.map((x) => [
        1 + rows.filter((y) => y.weekly > x.weekly).length + ".   " + x.id,
        x.weekly + " pts",
      ]),
      note:
        rows.length > 8
          ? "Selected places · " + rows.length + " players"
          : "Weekly puzzle bonuses settle on Monday.",
    };
  }
  if (demo) card.note = "Rehearsal · fictional league";
  const file = await paint(card, canvas);
  if (!box.isConnected || sealed()) return;
  cardTitle = "Trust No One · " + card.title;
  cardFile = file;
  box.hidden = false;
  box.scrollIntoView({ block: "center" });
}
function league() {
  let all = scores(),
    done = visible().some((e) => e.final && s.rs[e.id]);
  return (
    ranking("total", "League standings") +
    sharing() +
    panel(
      "<h2>" +
        (done ? "Final ceremony" : "Award holders") +
        "</h2>" +
        (visible().some((e) => s.rs[e.id])
          ? ""
          : "<p>Awards appear once the first results are in.</p>") +
        Object.entries<string>(
          !visible().some((e) => s.rs[e.id])
            ? ({} as Record<string, string>)
            : {
                Champion: "total",
                "Master Detective": "pre",
                "Round Table Oracle": "ban",
                "Grim Reaper": "kill",
                "Lone Wolf": "lone",
                "Fashionably Late": "avg",
                "Faithfully Wrong": "miss",
                "Games champion": "games",
              },
        )
          .map(([title, k]) => {
            let ids =
              k === "avg"
                ? s.late.filter((x) => all[x]?.n)
                : s.players.filter(
                    (x) => all[x].n || (k === "games" && all[x].games),
                  );
            let best = Math.max(...ids.map((i) => (all[i] as any)[k]));
            return (
              '<div class="line flip"><strong>' +
              title +
              "</strong><br>" +
              ((best > 0 &&
                ids
                  .filter((i) => (all[i] as any)[k] === best)
                  .map(cap)
                  .join(", ")) ||
                "Pending") +
              (best > 0 ? " · " + best : "") +
              "</div>"
            );
          })
          .join(""),
    ) +
    panel(
      "<h3>Your points · " +
        all[s.id].total +
        "</h3>" +
        breakdown(all[s.id].lines),
    ) +
    visible()
      .reverse()
      .map((e) => {
        let r = s.rs[e.id];
        return (
          "<details><summary>Episode " +
          e.id +
          " · " +
          (r ? "Results & picks" : "Awaiting results") +
          "</summary>" +
          (r
            ? '<p class="flip">' +
              Object.entries(r)
                .filter(
                  ([k, v]) =>
                    String(v) &&
                    (!["removed", "side", "last"].includes(k) || e.final),
                )
                .map(
                  ([k, v]) =>
                    labels[k] +
                    " · " +
                    esc(Array.isArray(v) ? v.join(", ") : v),
                )
                .join("<br>") +
              "</p>"
            : "") +
          s.players
            .map((i) => {
              let p = s.ps[e.id]?.[i];
              return p
                ? '<div class="line">' +
                    badge(i) +
                    "　<strong>" +
                    (r
                      ? linesFor(i, e).reduce((t, l) => t + l.value, 0)
                      : "…") +
                    " pts</strong><br>" +
                    esc(
                      [
                        "Banished " + p.ban,
                        p.kill && "Murdered " + p.kill,
                        p.offer && "Offer " + p.offer,
                        p.chip,
                        p.extra,
                        p.rival,
                        p.original.join(", "),
                        e.id === "1" &&
                          "Originals " + p.count + " · Removed " + p.removed,
                        e.final &&
                          p.side + " " + p.stake + " · " + p.last.join(", "),
                        refund(p, r) && "Chip returned",
                      ]
                        .filter(Boolean)
                        .join(" · "),
                    ) +
                    (r
                      ? "<details><summary>How this scored</summary>" +
                        breakdown(linesFor(i, e)) +
                        "</details>"
                      : "") +
                    "</div>"
                : "";
            })
            .join("") +
          "</details>"
        );
      })
      .join("")
  );
}
let invitationFile: File | undefined;
function invite() {
  if (!invitationFile)
    fetch("./faithfully-invited-s5-v2.png")
      .then((r) => {
        if (!r.ok) throw Error();
        return r.blob();
      })
      .then(
        (b) =>
          (invitationFile = new File([b], "faithfully-invited-s5-v2.png", {
            type: "image/png",
          })),
      )
      .catch(() => {});

  return panel(
    '<h2>Invite friends to predict</h2><div class="grid"><img class="invite-card" width="2400" height="1260" src="./faithfully-invited-s5-v2.png" alt="You’re faithfully invited to The Traitors Series 5 prediction league, starting 1 January on BBC One. A hooded figure signals for silence inside a circle of seats, one red."><div><p>' +
      message() +
      "</p>" +
      input("url", "Private invitation", url(), "readonly") +
      btn("share", "Share") +
      " " +
      btn("copy", "Copy") +
      btn("saveInvite", "Save image", "quiet") +
      "<p><small>If WhatsApp drops the link, use Copy and paste it beneath the image.</small></p>" +
      "</div></div>",
  );
}
const url = () => location.origin + location.pathname + "?series=5#" + s.code;
const message = () =>
  now() < lock(seed[0])
    ? "🗡️ I’ve set up a predictions league for the new series of The Traitors UK on BBC One. As we watch, we’ll predict who gets banished or murdered each episode. Reckon you can spot the Traitors? Get your first picks in before 8pm on 1 January."
    : "🗡️ Join our predictions league for the new series of The Traitors UK on BBC One. Watch along and predict who gets banished or murdered each episode. Bragging rights only.";
let feed: Feed | undefined,
  checkedAt = 0,
  checking = false;
function monitorPanel() {
  if (!feed) return "<p>Looking for the latest listings…</p>";
  const stamp = (v?: string) =>
    v
      ? new Date(v).toLocaleString("en-GB", {
          timeZone: "Europe/London",
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit",
        })
      : "Unavailable";
  const dates = proposals(feed, s.eps, now());
  const results = visible().filter(
    (e) => !s.rs[e.id] && feed?.episodes?.[e.id],
  );
  return (
    '<h3>Broadcast checks</h3><p>UK times · Suggestions only. The 8pm lock stays fixed.</p><small><a href="https://www.tvmaze.com/seasons/191161/the-traitors-season-5" target="_blank" rel="noreferrer">TVmaze</a> · ' +
    esc(stamp(feed.scheduleAt)) +
    " · Wikipedia · " +
    esc(stamp(feed.resultsAt)) +
    " · Radio Times " +
    esc(stamp(feed.newsAt)) +
    "</small>" +
    (feed.scheduleAt !== feed.checked || feed.resultsAt !== feed.checked
      ? "<p>One or more sources could not be refreshed. Check manually before confirming.</p>"
      : "") +
    (dates
      .map(
        (d) =>
          '<div class="row line"><span>Ep ' +
          d.id +
          " · " +
          esc(d.date) +
          " · " +
          esc(d.time) +
          (d.change ? " · Check change" : "") +
          "</span>" +
          (d.available
            ? btn("propose:" + d.id, "Review date")
            : "Add earlier episodes first") +
          "</div>",
      )
      .join("") || "<p>No new dates to review.</p>") +
    (results
      .map((e) => btn("proposal:" + e.id, "Review episode " + e.id + " draft"))
      .join(" ") ||
      "<p>No unpublished departure drafts for watched episodes.</p>") +
    btn("monitor", "Refresh listings", "quiet")
  );
}
async function monitor(force = false) {
  if (demo || !s.admin || sealed() || page !== "Admin" || checking) return;
  const box = document.querySelector<HTMLElement>("#monitor");
  if (!box) return;
  if (force || Date.now() - checkedAt > 600000) {
    checking = true;
    try {
      const res = await fetch("./broadcast.json", { cache: "no-store" });
      if (!res.ok) throw Error();
      feed = await res.json();
      checkedAt = Date.now();
    } catch {
      box.textContent =
        "Listings unavailable. You can still enter dates and results manually.";
      return;
    } finally {
      checking = false;
    }
  }
  const current = document.querySelector<HTMLElement>("#monitor");
  if (current && s.admin && !sealed()) current.innerHTML = monitorPanel();
}
setInterval(() => {
  if (!document.hidden) void monitor();
}, 600000);
let draft = 0;
function admin() {
  let e = s.eps[draft],
    r = e && s.rs[e.id];
  return (
    panel(
      "<h1>Castle keeper</h1>" +
        '<div class="chips">' +
        btn("remind", "Copy 7pm reminder", "quiet") +
        btn("backup", "Export backup JSON", "quiet") +
        "</div>" +
        (demo ? "" : '<div id="monitor">' + monitorPanel() + "</div>") +
        (!s.eps.length ? btn("seed", "Install the first five dates") : "") +
        '<form id="cast"><label>Cast · paste names separated by commas or lines<textarea required name="cast">' +
        esc(s.cast.join(", ")) +
        "</textarea></label>" +
        btn("wiki", "Fetch from Wikipedia") +
        submit("Confirm cast") +
        "</form>",
    ) +
    panel(
      "<h2>Air dates</h2>" +
        s.eps
          .map(
            (a, i) =>
              '<div class="row">Ep ' +
              a.id +
              " · " +
              time(a) +
              (a.final ? " · Final" : "") +
              (a.closed ? " · Murder closed" : "") +
              btn("edit:" + i, "Manage") +
              "</div>",
          )
          .join("") +
        btn("edit:" + s.eps.length, "Add episode") +
        '<form id="schedule"><h3>Episode ' +
        (draft + 1) +
        "</h3>" +
        input(
          "date",
          "Air date",
          e?.date,
          'type="date" required ' + (e && lock(e) <= now() ? "readonly" : ""),
        ) +
        sel(
          "closed",
          "Murder pick",
          ["Open", "Closed"],
          e?.closed ? "Closed" : "Open",
          true,
        ) +
        sel(
          "final",
          "Stage",
          ["Regular", "Final"],
          e?.final ? "Final" : "Regular",
          true,
        ) +
        submit("Save schedule") +
        "</form>",
    ) +
    (e && +e.id <= s.seen
      ? panel(
          '<form id="result"><h2>Episode ' +
            e.id +
            " results</h2><p>Comma-separated names. Leave void events blank.</p>" +
            input("ban", "Banished", r?.ban) +
            input("kill", "Murdered", r?.kill) +
            input("offer", "Recruitment offered", r?.offer) +
            input("departed", "Other departures", r?.departed) +
            (e.id === "1"
              ? input(
                  "original",
                  "Original Traitors, including secret",
                  r?.original,
                )
              : "") +
            (e.final
              ? input(
                  "removed",
                  "Total Traitors removed",
                  r?.removed,
                  'type="number" min="0" required',
                ) +
                sel(
                  "side",
                  "Winners",
                  ["Faithful", "Traitors"],
                  r?.side,
                  true,
                ) +
                input("last", "Prize winners", r?.last, "required")
              : "") +
            "<p>Check cliffhangers and recruitment offers against the broadcast. Only confirmed results affect points.</p>" +
            btn("wikiResults", "Fetch from Wikipedia") +
            submit("Confirm & publish results") +
            "</form>",
        )
      : "") +
    panel(
      "<h2>Players</h2>" +
        (recoveryLink
          ? '<div class="panel">Send privately to ' +
            esc(recoveryName) +
            " only. Expires in 30 minutes. The old PIN works until this link is used." +
            input("recovery", "One-use link", recoveryLink, "readonly") +
            btn("copyReset", "Copy private link") +
            "</div>"
          : "") +
        s.players
          .filter((i) => i !== s.id)
          .map(
            (i) =>
              '<div class="row">' +
              badge(i) +
              (demo ? "" : btn("release:" + i, "Reset PIN")) +
              btn("remove:" + i, "Remove") +
              "</div>",
          )
          .join("") +
        (demo ? "" : btn("rotate", "Replace invite link")),
    )
  );
}
async function wiki(results: boolean) {
  let params = new URLSearchParams({
    action: "parse",
    page: "The_Traitors_(British_TV_series)_series_5",
    prop: "text",
    format: "json",
    origin: "*",
  });
  let data = await (
    await fetch("https://en.wikipedia.org/w/api.php?" + params)
  ).json();
  if (!data.parse)
    throw Error("Article unavailable. Enter the draft manually.");
  let doc = new DOMParser().parseFromString(data.parse.text["*"], "text/html");
  let rows = Array.from(doc.querySelectorAll("table.wikitable tr")).map((r) =>
    Array.from(r.querySelectorAll("th,td")).map((c) =>
      c.textContent
        .replace(/\[.*?\]/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    ),
  );
  let names = rows
    .filter((r) => r[1]?.match(/^\d{2}$/))
    .map((r) => r[0])
    .filter((x) => x.length < 45);
  if (!results && names.length) {
    app.querySelector("textarea")!.value = [...new Set(names)].join(", ");
  } else if (results) {
    let found = 0;
    for (let [k, word] of [
      ["ban", "banished"],
      ["kill", "murdered"],
    ]) {
      let matches = rows
        .filter(
          (r) =>
            s.cast.includes(r[0]) &&
            new RegExp(
              word + "[^|]{0,25}episode\\s*" + (draft + 1) + "\\b",
              "i",
            ).test(r.join("|")),
        )
        .map((r) => r[0]);
      if (matches.length) {
        (
          app.querySelector("#result [name=" + k + "]") as HTMLInputElement
        ).value = matches.join(", ");
        found++;
      }
    }
    if (!found) throw Error("No matching result rows. Enter manually.");
  } else throw Error("No cast rows recognised. Paste names manually.");
  toast("Draft only. Review before confirming.");
}
let signedOut = false;
let lastPage = "";
function render() {
  const open = [...app.querySelectorAll("details[open] > summary")].map(
    (x) => x.textContent,
  );
  const here = page + (recap?.id || "");
  app.classList.toggle("still", here === lastPage);
  draw();
  app.querySelectorAll("details > summary").forEach((x) => {
    if (here === lastPage && open.includes(x.textContent))
      (x.parentElement as HTMLDetailsElement).open = true;
  });
  lastPage = here;
}
function draw() {
  app.classList.remove("cloak");
  if (document.querySelector("#preview:not([hidden])")) cardFile = undefined;
  if (demo) localStorage.rehearsal = JSON.stringify(s);
  if (!s.id) {
    recap = undefined;
    signedOut = true;
    app.innerHTML = join();
    return;
  }
  // Arrive at the top after joining or signing in
  if (signedOut) {
    signedOut = false;
    scrollTo(0, 0);
  }
  if (cloud) {
    cloud.observe(
      s,
      () => {
        pending = true;
      },
      (rows) => {
        incoming = rows;
      },
      () => {
        toast("Live sync paused. Refresh to reconnect.");
      },
    );
  }
  for (const e of s.eps) if (lock(e) <= now()) clearDraft(e);
  if (recap) {
    app.innerHTML = results(recap);
    return;
  }
  if (sealed()) {
    editing = false;
    if (page !== "Games") page = "Picks";
  }
  let tabs = sealed()
    ? ["Picks", "Games"]
    : [
        "Picks",
        "League",
        "Games",
        ...(demo ? [] : ["Invite"]),
        ...(s.admin ? ["Admin"] : []),
      ];
  const completed = s.games.filter(
    (g) => g.id === s.id && g.date === day(now()),
  ).length;
  let body =
    page === "Games"
      ? games(day(now()), s.id, s.games, demo) +
        '<div class="grid">' +
        ranking("daily", "Today") +
        ranking("weekly", "This week") +
        "</div>"
      : sealed()
        ? seal()
        : page === "Picks"
          ? picks()
          : page === "League"
            ? league()
            : page === "Invite"
              ? invite()
              : admin();
  app.innerHTML =
    (demo
      ? '<div class="row"><small>Rehearsal · ' +
        new Date(now()).toISOString().slice(0, 16).replace("T", " ") +
        " UK</small>" +
        btn("advance", "Simulate next lock") +
        btn("clock", "Set time") +
        btn("reset", "Reset") +
        btn("exit", "Exit") +
        "</div>"
      : "") +
    "<nav>" +
    tabs.map((t) => btn(t, t, page === t ? "active" : "")).join("") +
    "</nav>" +
    body +
    (page === "Picks"
      ? '<aside class="trail"><div><small>Daily games · ' +
        scores()[s.id].daily +
        " / 40</small><br>" +
        completed +
        " of 4 trials complete · Weekly winners earn 10 pts</div>" +
        btn("puzzles", completed === 4 ? "See scores" : "Play →") +
        "</aside>"
      : "") +
    '<div class="row">' +
    badge(s.id) +
    btn("reload", "Refresh", "quiet") +
    btn("logout", "Sign out", "quiet") +
    "</div>";
  restoreForm();
  clockTick();
  void monitor();
}
let pending = false,
  incoming: any[] | undefined;
function clockTick() {
  const el = document.getElementById("countdown");
  if (!el || !next()) return;
  const seconds = Math.max(0, Math.ceil((lock(next()) - now()) / 1000));
  el.classList.toggle("lastHour", seconds <= 3600);
  const pad = (value: number) => String(Math.floor(value)).padStart(2, "0");
  const units: [number, string][] = [
    [Math.floor(seconds / 86400), "days"],
    [Math.floor(seconds / 3600) % 24, "hours"],
    [Math.floor(seconds / 60) % 60, "mins"],
    [seconds % 60, "secs"],
  ];
  const shown = units.filter(([v, l]) => l !== "days" || v);
  el.setAttribute(
    "aria-label",
    seconds ? shown.map((u) => u.join(" ")).join(", ") + " left" : "Locked",
  );
  el.innerHTML = seconds
    ? shown
        .map(
          ([v, l]) =>
            "<span><b>" + pad(v) + "</b><small>" + l + "</small></span>",
        )
        .join("")
    : "Locked";
}
let editing = false;
app.addEventListener("input", (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.name === "pin") el.value = el.value.replace(/[^0-9]/g, "").slice(0, 6);
  const form = el.closest<HTMLFormElement>("#picks");
  if (form) {
    editing = true;
    form.querySelector<HTMLElement>(".draftNote")!.hidden = false;
    remember(form);
  }
});
app.addEventListener("focusin", (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.name === "pin")
    setTimeout(() => {
      if (el === document.activeElement) el.scrollIntoView({ block: "center" });
    }, 350);
});
async function refresh() {
  if (cloud) {
    try {
      if (!(await cloud.load(s))) s = blank();
    } catch (err) {
      if (!s.id) await cloud.logout();
      throw err;
    }
  }
  render();
}
// The episode just opened, shown once before the next round of picks
let recap: Episode | undefined;
async function unlock() {
  const opened = next();
  toast("");
  sfx("reveal");
  if (cloud) await cloud.seen(s.id, s.seen + 1);
  s.seen++;
  attempts = 0;
  editing = false;
  recap = opened;
  await refresh();
  scrollTo(0, 0);
}
const linesFor = (i: string, e: Episode) =>
  (scores()[i]?.lines || []).filter((l) =>
    l.round === "Series"
      ? l.label === "Traitors removed"
        ? e.final
        : e.id === "1"
      : l.round === e.id,
  );
const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1);
const labels: Record<string, string> = {
  ban: "Banished",
  kill: "Murdered",
  offer: "Offered recruitment",
  original: "Original Traitors",
  removed: "Traitors removed",
  side: "Winners",
  last: "Prize winners",
  departed: "Also left",
};
// Compare the same roster and weekly bonuses, changing only the episode.
function movement(e: Episode) {
  const prior = visible().filter((a) => Number(a.id) < Number(e.id));
  const rank = (list: Episode[]) => {
    const table = tally(s.players, list, s.ps, s.rs, s.games, day(now()));
    return (
      1 +
      Object.values(table).filter((row) => row.total > table[s.id].total).length
    );
  };
  const place = rank([...prior, e]),
    change = rank(prior) - place;
  const delta =
    change > 0 ? "Up " + change : change < 0 ? "Down " + -change : "No change";
  return (
    '<p class="movement">League position · #' +
    place +
    (prior.length ? " · " + delta : "") +
    "</p>"
  );
}
function bestPrediction(e: Episode) {
  const best = Object.entries(scores()).flatMap(([id, row]) => {
    const lines = row.lines.filter((l) => l.round === e.id);
    if (lines.some((l) => l.label.includes("episode cancelled"))) return [];
    return lines
      .filter((l) => l.label.startsWith("Lone Wolf"))
      .map((l) => ({
        id,
        kind: l.label.includes("Banishment") ? "ban" : "kill",
      }));
  });
  if (best.length !== 1) return "";
  const { id, kind } = best[0];
  const p = s.ps[e.id][id];
  const primary = kind === "ban" ? p.ban : p.kill;
  const hits = kind === "ban" ? s.rs[e.id].ban : s.rs[e.id].kill;
  const name = hits.includes(primary) ? primary : p.extra;
  return panel(
    '<div class="eyebrow">Standout prediction</div><p>' +
      esc(cap(id)) +
      " called the " +
      (kind === "ban" ? "banishment" : "murder") +
      " of " +
      esc(name) +
      ".</p>",
  );
}
function results(e: Episode) {
  const r = s.rs[e.id];
  const lines = linesFor(s.id, e);
  const points = lines.reduce((sum, l) => sum + l.value, 0);
  const names = (v: string[]) => esc(v.join(", ")) || "Nobody";
  return (
    hero("Episode " + e.id, r ? "The castle has spoken" : "Results to follow") +
    (r
      ? panel(
          "<h2>Who left</h2><p>Banished · <strong>" +
            names(r.ban) +
            "</strong><br>Murdered · <strong>" +
            names(r.kill) +
            "</strong></p>",
        ) +
        panel(
          '<div class="personal"><h2>You scored <span data-count="' +
            points +
            '">' +
            points +
            "</span> pts</h2>" +
            movement(e) +
            breakdown(lines) +
            "</div>",
        ) +
        bestPrediction(e) +
        panel(
          '<div class="ring" style="--n:' +
            s.cast.length +
            '">' +
            s.cast
              .map(
                (c, i) =>
                  '<i style="--i:' +
                  i +
                  '" class="' +
                  ([...r.ban, ...r.kill, ...r.departed].includes(c)
                    ? "gone"
                    : "") +
                  '"></i>',
              )
              .join("") +
            "</div><h2>Who everyone suspected</h2>" +
            s.players
              .map(
                (i) =>
                  '<div class="row line"><span>' +
                  esc(cap(i)) +
                  "</span><strong>" +
                  esc(s.ps[e.id]?.[i]?.ban || "No pick") +
                  (r.ban.includes(s.ps[e.id]?.[i]?.ban || "") ? " ✓" : "") +
                  "</strong></div>",
              )
              .join(""),
        )
      : panel(
          "<p>Your picks are safe. Scores appear under League once results are confirmed.</p>",
        )) +
    btn(
      "recapDone",
      sealed()
        ? "Open the next episode"
        : s.eps[s.seen]
          ? "Make your next picks"
          : "See the league",
      "primary",
    )
  );
}
function simulate() {
  let e = s.eps[aired()];
  if (!e || sealed()) throw Error("Catch up first, or reset after the final.");
  let cast = remaining(),
    ps = (s.ps[e.id] ??= {});
  for (let [j, i] of s.players.entries())
    if (i !== s.id)
      ps[i] = {
        ...empty(),
        ban: cast[j % cast.length],
        kill: cast[(j + 2) % cast.length],
        original: fake.slice(1, 4),
        count: 3,
        removed: 4,
      };
  s.clock = lock(e) + 3600000;
  today = day(now());
  s.rs[e.id] = {
    ban: cast.slice(0, 1),
    kill: e.closed ? [] : cast.slice(1, 2),
    offer: [],
    departed: [],
    original: e.id === "1" ? ["Ada", "Dion", "Kit"] : [],
    removed: 4,
    side: "Faithful",
    last: cast.slice(-2),
  };
  page = "Picks";
  render();
}
async function action(a: string) {
  let [cmd, v] = a.split(":");
  if (cmd === "editPicks" || cmd === "discardDraft") {
    const e = next();
    if (!e || sealed()) return render();
    if (cmd === "discardDraft") {
      if (
        getDraft(e) &&
        !confirm(
          "Discard these local changes? Submitted picks will stay as they are.",
        )
      )
        return;
      clearDraft(e);
      editing = false;
    } else editKey = draftKey(e);
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "card") return preview(v);
  if (cmd === "closeCard") {
    document.getElementById("preview")!.hidden = true;
    cardFile = undefined;
    return;
  }
  if (
    (cmd === "sendCard" || cmd === "saveCard") &&
    cardFile &&
    !sealed() &&
    page === "League"
  ) {
    const files = [cardFile];
    if (
      cmd === "sendCard" &&
      navigator.share &&
      navigator.canShare?.({ files })
    ) {
      try {
        await navigator.share({ files, title: cardTitle, text: cardTitle });
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }
    download(cardFile);
    toast("Image saved. Attach it to your WhatsApp message.");
    return;
  }
  if (cmd === "ics") {
    const fmt = (ms: number) =>
      new Date(ms).toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
    const lines = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Trust No One//Traitors UK S5//EN",
      ...s.eps.flatMap((e) => {
        const start = lock(e);
        return [
          "BEGIN:VEVENT",
          "UID:trust-no-one-ep-" + e.id + "@harrydbarnes.github.io",
          "DTSTART:" + fmt(start),
          "DTEND:" + fmt(start + 3600000),
          "SUMMARY:Trust No One · Episode " + e.id + " picks lock",
          "DESCRIPTION:Get your Traitors UK Series 5 picks in before 8pm UK.",
          "BEGIN:VALARM",
          "TRIGGER:-PT30M",
          "ACTION:DISPLAY",
          "DESCRIPTION:30 minutes until Episode " + e.id + " picks lock!",
          "END:VALARM",
          "END:VEVENT",
        ];
      }),
      "END:VCALENDAR",
    ].join("\r\n");
    download(
      new File([lines], "trust-no-one-schedule.ics", {
        type: "text/calendar;charset=utf-8",
      }),
    );
    return toast("Calendar file saved");
  }
  if (cmd === "backup") {
    const file = new File(
      [JSON.stringify(s, null, 2)],
      "trust-no-one-backup-" + day(now()) + ".json",
      { type: "application/json" },
    );
    download(file);
    return toast("Backup JSON saved");
  }
  if (cmd === "dismissIntro") {
    localStorage[guideKey()] = "1";
    document.querySelector(".introStrip")?.remove();
    return;
  }
  if (cmd === "remind") {
    const e = s.eps.find((a) => lock(a) > now());
    const link = s.code ? url() : location.origin + location.pathname;
    const text = e
      ? `🗡️ Trust No One reminder: Episode ${e.id} picks lock at ${time(e)}! Get your predictions in before 8pm:\n${link}`
      : `🗡️ Trust No One: check the latest standings and daily games:\n${link}`;
    await navigator.clipboard.writeText(text);
    return toast("Reminder copied");
  }
  if (cmd === "openGate") {
    sfx("seal");
    opened = true;
    localStorage.castleOpened = "1";
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
      app.querySelector(".summons")?.classList.add("revealing");
      await new Promise((resolve) => setTimeout(resolve, 450));
    }
    render();
    app
      .querySelector<HTMLInputElement>("[name=id]")
      ?.focus({ preventScroll: true });
    return;
  }
  if (cmd === "exit" && location.protocol === "file:")
    return toast("Close this tab to leave the rehearsal.");
  if (cmd === "demo" || cmd === "exit") {
    location.href = location.pathname + (cmd === "demo" ? "?rehearse" : "");
    return;
  }
  if (cmd === "reset" || cmd === "logout") s.eps.forEach(clearDraft);
  if (cmd === "reset") {
    localStorage.removeItem("rehearsal");
    location.reload();
    return;
  }
  if (cmd === "advance") return simulate();
  if (cmd === "clock") {
    let raw = prompt(
      "Rehearsal date and time (UK, YYYY-MM-DD HH:MM)",
      new Date(s.clock).toISOString().slice(0, 16).replace("T", " "),
    );
    if (!raw) return;
    let t = Date.parse(raw.replace(" ", "T") + "Z");
    if (!Number.isFinite(t) || t < s.clock)
      throw Error("Move forwards, or reset to rewind.");
    s.clock = t;
    today = day(t);
    page = "Picks";
    return render();
  }
  if (cmd === "name") {
    entry = v;
    render();
    app.querySelector<HTMLInputElement>("[name=pin]")?.focus();
    return;
  }
  if (cmd === "help") return void openGuide();
  if (cmd === "catchup") {
    if (!confirm("Reveal every result so far?")) return;
    while (sealed()) {
      if (cloud) await cloud.seen(s.id, s.seen + 1);
      s.seen++;
    }
    page = "League";
    return refresh();
  }
  if (cmd === "recapDone") {
    recap = undefined;
    page = !sealed() && !s.eps[s.seen] ? "League" : "Picks";
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "logout") {
    recap = undefined;
    cloud?.observe(
      blank(),
      () => {},
      () => {},
      () => {},
    );
    await cloud?.logout();
    if (demo) {
      s = blank();
      localStorage.removeItem("rehearsal");
      location.reload();
    } else location.reload();
    return;
  }
  if (cmd === "reload") {
    editing = false;
    return refresh();
  }
  if (cmd === "monitor") return monitor(true);
  if (
    (cmd === "propose" || cmd === "proposal") &&
    s.admin &&
    feed &&
    !sealed()
  ) {
    if (cmd === "propose") {
      const d = proposals(feed, s.eps, now()).find(
        (x) => x.id === v && x.available,
      );
      if (!d) return;
      draft = +v - 1;
      render();
      const date = app.querySelector<HTMLInputElement>(
        "#schedule [name=date]",
      )!;
      date.value = d.date;
      date.scrollIntoView({ block: "center" });
      toast("Draft date only. Check the stage and save to confirm.");
    } else {
      const data = readDraft(feed, v, s.seen, s.cast);
      if (!data || s.rs[v]) return;
      draft = +v - 1;
      render();
      const f = app.querySelector<HTMLFormElement>("#result")!;
      for (const k of ["ban", "kill"] as const)
        f.querySelector<HTMLInputElement>("[name=" + k + "]")!.value =
          data[k].join(", ");
      const note = document.createElement("p");
      note.textContent =
        "Wikipedia draft. Verify names, twists and any missing events before publishing." +
        (data.unknown.length ? " Unmatched: " + data.unknown.join(", ") : "");
      if (!data.reports.length)
        note.append(" No matching Radio Times report in this check.");
      for (const report of data.reports) {
        const link = document.createElement("a");
        link.href = report.url;
        link.target = "_blank";
        link.rel = "noreferrer";
        link.textContent =
          " Radio Times · " + report.name + " (" + report.event + ")";
        note.append(link);
      }
      f.prepend(note);
      f.scrollIntoView({ block: "start" });
    }
    return;
  }
  if (cmd === "edit") {
    draft = +v;
    render();
    document.querySelector("#schedule")?.scrollIntoView({ block: "center" });
    return;
  }
  if (cmd === "wiki" || cmd === "wikiResults")
    return wiki(cmd === "wikiResults");
  if (cmd === "seed") {
    await Promise.all(seed.map((e) => cloud!.schedule(e)));
    return refresh();
  }
  if (cmd === "saveInvite") {
    if (invitationFile) download(invitationFile);
    else toast("Image still loading. Try again shortly.");
    return;
  }
  if (cmd === "copy" || cmd === "share") {
    if (cmd === "share" && navigator.share) {
      try {
        const files = invitationFile ? [invitationFile] : [];
        if (files.length && navigator.canShare?.({ files })) {
          await navigator.share({ files, text: message(), url: url() });
          return;
        }
        await navigator.share({ text: message(), url: url() });
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }
    await navigator.clipboard.writeText(message() + "\n" + url());
    return toast("Invitation copied");
  }
  if (cmd === "copyReset") {
    await navigator.clipboard.writeText(recoveryLink);
    return toast("Private link copied");
  }
  if (cmd === "release" && cloud) {
    if (
      !confirm(
        "Generate a private reset link for " +
          v +
          "? This cancels their previous reset link.",
      )
    )
      return;
    recoveryLink = await cloud.recovery(s.code, v);
    recoveryName = v;
    render();
    const el = app.querySelector<HTMLInputElement>("[name=recovery]")!;
    el.scrollIntoView({ block: "center" });
    el.select();
    return;
  }
  if (["remove", "rotate"].includes(cmd)) {
    recoveryLink = "";
    if (
      !confirm(
        cmd === "rotate"
          ? "Invalidate the old invite for everyone?"
          : cmd + " " + v + "?",
      )
    )
      return;
    if (cmd === "rotate") await cloud!.rotate(s.code, crypto.randomUUID());
    else if (cloud) await cloud.removePlayer(s.code, v);
    else if (cmd === "remove") s.players = s.players.filter((i) => i !== v);
    await refresh();
    localStorage.invite = s.code;
    return;
  }
  if (cmd === "puzzles") {
    editing = false;
    page = "Games";
    await gameAction("back");
    scrollTo(0, 0);
    return;
  }
  if (cmd === "game") {
    return gameAction(v);
  }
  editing = false;
  page = cmd;
  render();
  void app.offsetWidth;
  app.classList.add("cloak");
  scrollTo(0, 0);
}
async function gameAction(v: string) {
  if (v.startsWith("letter") || v === "erase") {
    await play(v, async () => {});
    return;
  }

  await play(v, async (game, date, points) => {
    let row = { game, date, points, id: s.id };
    if (cloud)
      await cloud.put("games/" + date + "/scores/" + s.id + "_" + game, row);
    s.games = s.games.filter(
      (g) => g.id !== s.id || g.game !== game || g.date !== date,
    );
    s.games.push(row);
    toast(game + " · " + points + " / 10 banked");
  });
  render();
  if (v === "submit")
    app
      .querySelector<HTMLInputElement>("[name=word]")
      ?.focus({ preventScroll: true });
  if (["Cipher", "Tables", "Spot", "Cauldron", "back"].includes(v))
    scrollTo(0, 0);
}
async function form(f: HTMLFormElement) {
  let d = Object.fromEntries(new FormData(f)) as Record<string, string>;
  if (f.getAttribute("id") === "join") {
    let i = d.id.toLowerCase();
    if (!/^[a-z0-9_-]{1,20}$/.test(i) || i in Object.prototype)
      throw Error(
        "Use a different name with letters, numbers, dash or underscore.",
      );
    if (!demo && !/^[0-9]{4,6}$/.test(d.pin)) throw Error("Use 4 to 6 digits.");
    if (demo) {
      if (!s.players.includes(i)) s.players.push(i);
      if (aired()) s.late.push(i);
      s.id = i;
    } else {
      await cloud!.login(
        i,
        d.pin,
        code,
        directory[i],
        recovering ? resetSecret : "",
      );
      recovering = false;
      entry = "";
      history.replaceState(null, "", location.pathname);
      localStorage.invite = code;
    }
    await refresh();
    if (s.id) help.classList.add("seated");
    return;
  }
  if (f.getAttribute("id") === "puzzle") return gameAction("submit");
  if (f.getAttribute("id") === "unlock") {
    let r = s.rs[next().id];
    if (
      r
        ? [...r.ban, ...r.kill, ...r.departed].some(
            (x) => x.toLowerCase() === d.left.trim().toLowerCase(),
          )
        : await cloud!.check(next().id, d.left)
    )
      return unlock();
    attempts++;
    toast("That name didn’t match.");
    return render();
  }
  if (f.getAttribute("id") === "picks") {
    let e = next();
    if (!e || e.id !== f.dataset.episode || sealed())
      throw Error("The deadline has passed.");
    let p: PickRow = {
      ...empty(),
      ban: d.ban,
      kill: d.kill || "",
      offer: d.offer || "",
      extra: d.extra || "",
      rival: d.rival || "",
      chip: d.chip || "",
      side: d.side || "Faithful",
      target: d.target || "ban",
      stake: +d.stake || 0,
      removed: +d.removed || 0,
      count: +d.count || 0,
      last: [d.last0, d.last1].filter(Boolean),
      original: [d.o0, d.o1, d.o2, d.o3].filter(Boolean),
    };
    if (
      new Set(p.original).size !== p.original.length ||
      new Set(p.last).size !== p.last.length ||
      (p.extra && p.extra === (p.target === "ban" ? p.ban : p.kill))
    )
      throw Error(
        "Choose different names for each selection in the same category.",
      );
    // A late arrival keeps their first removed count
    const first = visible()
      .map((a) => s.ps[a.id]?.[s.id])
      .find(Boolean);
    if (e.id !== "1" && first && !s.ps["1"]?.[s.id]) p.removed = first.removed;
    if (p.original.length > 3 && p.count !== 4)
      throw Error("Only name a fourth Traitor if your count is 4.");
    if (cloud) await cloud.save(e, s.id, p, s.ps[e.id]?.[s.id]);
    (s.ps[e.id] ??= {})[s.id] = p;
    editing = false;
    clearDraft(e);
    sfx("save");
    render();
    app.querySelector(".panel")?.classList.add("justSaved");
    scrollTo(0, 0);
    toast("Saved. You can edit until 8pm.");
    return;
  }
  if (f.getAttribute("id") === "cast") {
    let names = split(d.cast);
    if (!names.length) throw Error("Add cast names.");
    if (
      s.cast.length &&
      s.cast.some((n) => !names.includes(n)) &&
      !confirm(
        "Removing or renaming cast can invalidate earlier picks. Continue?",
      )
    )
      return;
    if (cloud) await cloud.put("config/cast", { names });
    s.cast = names;
  }
  if (f.getAttribute("id") === "schedule") {
    let e = {
      id: String(draft + 1),
      date: d.date,
      closed: d.closed === "Closed",
      final: d.final === "Final",
    };
    if (
      (draft && s.eps[draft - 1].date >= e.date) ||
      s.eps[draft + 1]?.date <= e.date ||
      (e.final && s.eps[draft + 1]) ||
      s.eps[draft - 1]?.final
    )
      throw Error("Check the episode order and final.");
    if (
      !demo &&
      s.eps[draft] &&
      lock(s.eps[draft]) <= now() &&
      e.date !== s.eps[draft].date
    )
      throw Error("A locked episode cannot be reopened.");
    if (cloud) await cloud.schedule(e);
    s.eps[draft] = e;
  }
  if (f.getAttribute("id") === "result") {
    let e = s.eps[draft],
      r: Result = {
        ban: split(d.ban),
        kill: split(d.kill),
        offer: split(d.offer),
        departed: split(d.departed),
        original: split(d.original || ""),
        removed: +d.removed || 0,
        side: d.side || "",
        last: split(d.last || ""),
      };
    if (
      [r.ban, r.kill, r.offer, r.departed, r.original, r.last]
        .flat()
        .some((n) => !s.cast.includes(n))
    )
      throw Error("Use exact cast names.");
    if (e.closed && r.kill.length) {
      r.departed = [...new Set([...r.departed, ...r.kill])];
      r.kill = [];
    }
    if (
      !confirm(
        "Publish episode " +
          e.id +
          "?\nBanished: " +
          (r.ban.join(", ") || "nobody") +
          "\nMurdered: " +
          (r.kill.join(", ") || "nobody") +
          (r.original.length
            ? "\nOriginal Traitors: " + r.original.join(", ")
            : ""),
      )
    )
      return;
    if (cloud) await cloud.publish(e.id, r);
    s.rs[e.id] = r;
  }
  await refresh();
  toast("Saved");
}
app.addEventListener("submit", (ev) => {
  ev.preventDefault();
  run(() => form(ev.target as HTMLFormElement));
});
app.addEventListener("click", (ev) => {
  let a = (ev.target as HTMLElement).closest("button")?.dataset.act;
  if (a) run(() => action(a));
});
app.addEventListener("change", (ev) => {
  if ((ev.target as HTMLInputElement).name === "chip") {
    extras();
    remember(app.querySelector<HTMLFormElement>("#picks")!);
    if (app.querySelector("#extras p")) {
      requestAnimationFrame(() =>
        app.querySelector("#extras")?.scrollIntoView({ block: "nearest" }),
      );
    }
    if ((ev.target as HTMLSelectElement).value === "Dagger") {
      app.classList.add("strike");
      setTimeout(() => app.classList.remove("strike"), 650);
    }
  }
});
let holding: any;
function hold(ev: Event) {
  if ((ev.target as HTMLElement).id === "hold" && !holding) {
    holding = setTimeout(() => {
      holding = null;
      run(unlock);
    }, 1000);
  }
}
app.onpointerdown = hold;
app.onkeydown = (e) => {
  if ([" ", "Enter"].includes(e.key) && !e.repeat) hold(e);
};
for (let event of ["pointerup", "pointercancel", "keyup", "blur"])
  window.addEventListener(event, () => {
    clearTimeout(holding);
    holding = null;
  });
let today = day(now());
setInterval(() => {
  clockTick();
  if (!busy && s.id && !document.hidden) {
    if (incoming) {
      const old = s.games.filter((g) => g.date === today);
      const rows = incoming;
      incoming = undefined;
      if (JSON.stringify(old) !== JSON.stringify(rows)) {
        s.games = [...s.games.filter((g) => g.date !== today), ...rows];
        if (
          (page === "League" && !app.querySelector("#preview:not([hidden])")) ||
          (page === "Games" &&
            !app.querySelector('#puzzle, [data-act="game:back"]'))
        )
          render();
      }
    }
    if (
      pending &&
      page !== "Admin" &&
      !editing &&
      !app.querySelector("#preview:not([hidden])") &&
      !app.querySelector("#puzzle,[name=left]")
    ) {
      pending = false;
      run(refresh);
      return;
    }
  }

  if (
    s.id &&
    !busy &&
    (today !== day(now()) ||
      (!recap &&
        sealed() &&
        page !== "Games" &&
        !document.querySelector(".sealed")))
  ) {
    today = day(now());
    editing = false;
    incoming = undefined;
    render();
    run(refresh);
  }
}, 1000);
async function start() {
  if (!demo && import.meta.env.VITE_FIREBASE_CONFIG) {
    cloud = await import("./cloud");
    if (!recovering && (await cloud.load(s))) {
      localStorage.invite = s.code;
      history.replaceState(null, "", location.pathname);
      return render();
    }
    if (code && /^[\w-]{12,100}$/.test(code)) {
      localStorage.removeItem("invite");
      directory = await cloud.directory(code);
      if (recovering && !directory[entry])
        throw Error("Reset link no longer valid.");
      localStorage.invite = code;
      history.replaceState(null, "", location.pathname);
    }
  }
  render();
}
run(async () => {
  try {
    await start();
  } catch (e) {
    render();
    throw e;
  }
});

// Running count of required picks beside the save button
function countPicks() {
  const out = document.querySelector("#picked");
  if (!out) return;
  const need = [
    ...document.querySelectorAll<HTMLSelectElement>("#picks select[required]"),
  ];
  const current = app.querySelector(".steps [aria-current]");
  const status = editing
    ? app.querySelector("#picks")?.getAttribute("data-storage") === "tab"
      ? " · Draft in tab only"
      : " · Local draft only"
    : "";
  const text = current
    ? "Step " + current.textContent![0] + " of 3" + status
    : need.filter((x) => x.value).length +
      " of " +
      need.length +
      " picked" +
      status;
  const saved = !editing && !!next() && !!s.ps[next().id]?.[s.id];
  const label = (saved ? "Saved ✓ · " : "") + text;
  out.classList.toggle(
    "urgent",
    editing && !!next() && lock(next()) - now() < 600000,
  );
  if (out.textContent !== label) out.textContent = label;
}
app.addEventListener("input", countPicks);
app.addEventListener("input", () => {
  const box = document.getElementById("toast")!;
  if (box.textContent?.startsWith("Please choose")) box.textContent = "";
});
new MutationObserver(countPicks).observe(app, {
  childList: true,
  subtree: true,
});

// Mobile browsers can shrink only the visual viewport when the keyboard opens.
function positionSaveBar(event: Event) {
  const view = window.visualViewport;
  const bar = app.querySelector<HTMLElement>(".savebar");
  const field = app.querySelector("#picks input:focus, #picks textarea:focus");
  if (!view || !bar || !field || !matchMedia("(max-width: 799px)").matches)
    return;
  const inset = Math.max(0, window.innerHeight - view.height - view.offsetTop);
  bar.style.setProperty("--keyboard", inset + "px");
  if (event.type === "scroll") return;
  const bounds = field.getBoundingClientRect();
  const bottom = bar.getBoundingClientRect().top - 12;
  const top = view.offsetTop + 70;
  if (bounds.bottom > bottom) scrollBy(0, bounds.bottom - bottom);
  else if (bounds.top < top) scrollBy(0, bounds.top - top);
}
// Hide the menu only while the keyboard is really up. Hiding it on focus let it
// reappear under a finger mid-tap, which swallowed the tap.
window.visualViewport?.addEventListener("resize", () =>
  document.body.classList.toggle(
    "keyboard",
    window.innerHeight - window.visualViewport!.height > 150,
  ),
);
window.visualViewport?.addEventListener("resize", positionSaveBar);
window.visualViewport?.addEventListener("scroll", positionSaveBar);
app.addEventListener("focusin", positionSaveBar);
setInterval(countPicks, 1000);

// Tap-a-name grids over the cast dropdowns and the host's result boxes
function grids() {
  app
    .querySelectorAll<HTMLSelectElement>(
      "#picks select:is([name=chip], [name=target], [name=rival], [name=side]):not([data-grid])",
    )
    .forEach((el) => {
      el.dataset.grid = "1";
      el.classList.add("hiddenSelect");
      el.setAttribute("aria-hidden", "true");
      const isChip = el.name === "chip";
      const open = new Set([...el.options].map((o) => o.value).filter(Boolean));
      const box = document.createElement("div");
      box.className = isChip ? "choices chipsList" : "choices";
      box.setAttribute("role", "group");
      box.setAttribute(
        "aria-label",
        el.closest("label")!.firstChild!.textContent!,
      );
      for (const value of isChip ? chips : [...open]) {
        const b = document.createElement("button");
        b.type = "button";
        b.disabled = !open.has(value);
        b.innerHTML =
          "<strong>" +
          esc(
            el.name === "target"
              ? value === "ban"
                ? "Banishment"
                : "Murder"
              : isChip
                ? value
                : cap(value),
          ) +
          "</strong>" +
          (isChip
            ? "<small>" +
              (b.disabled ? "Not available. " : "") +
              info[chips.indexOf(value)] +
              "</small>"
            : "");
        b.setAttribute("aria-pressed", String(el.value === value));
        b.onclick = () => {
          el.value = isChip && el.value === value ? "" : value;
          box
            .querySelectorAll("button")
            .forEach((x) =>
              x.setAttribute("aria-pressed", String(x === b && !!el.value)),
            );
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        };
        box.append(b);
      }
      el.closest("label")!.after(box);
      el.tabIndex = -1;
      el.addEventListener("invalid", (event) => {
        event.preventDefault();
        if (el !== el.form?.querySelector(":invalid")) return;
        box.scrollIntoView({ block: "center" });
        box.querySelector("button")?.focus({ preventScroll: true });
        toast("Please choose an option.");
      });
    });
  app
    .querySelectorAll<HTMLSelectElement>("#picks select:not([data-grid])")
    .forEach((el) => {
      if (["chip", "side", "target", "rival"].includes(el.name)) return;
      el.dataset.grid = "1";
      el.classList.add("hiddenSelect");
      el.setAttribute("aria-hidden", "true");
      const box = document.createElement("details");
      const title = document.createElement("summary");
      title.textContent = el.value || "Tap to choose";
      const list = document.createElement("div");
      box.append(title, list);
      el.tabIndex = -1;
      el.addEventListener("invalid", (event) => {
        event.preventDefault();
        if (el === el.form?.querySelector(":invalid")) {
          box.open = true;
          title.focus();
          title.scrollIntoView({ block: "center" });
          toast("Please choose a name.");
        }
      });
      for (const o of el.options) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = o.value || "Clear";
        b.onclick = () => {
          el.value = o.value;
          title.textContent = o.value || "Tap to choose";
          box.open = false;
          title.focus({ preventScroll: true });
          title.scrollIntoView({ block: "nearest" });
          el.dispatchEvent(new Event("input", { bubbles: true }));
        };
        list.append(b);
      }
      const label = el.closest("label")!;
      if (label.parentElement?.classList.contains("grid")) {
        const field = document.createElement("div");
        label.before(field);
        field.append(label);
      }
      label.after(box);
    });
  // Quick-tap pills for Original Traitors count (3/4/Other) and Traitors removed (3..7/Other)
  app
    .querySelectorAll<HTMLInputElement>(
      "#picks input:is([name=count], [name=removed]):not([data-grid])",
    )
    .forEach((el) => {
      el.dataset.grid = "1";
      const presets =
        el.name === "count" ? ["3", "4"] : ["3", "4", "5", "6", "7"];
      const box = document.createElement("div");
      box.className = "chips numPills";
      box.setAttribute("role", "group");
      box.setAttribute(
        "aria-label",
        el.closest("label")!.firstChild!.textContent!,
      );
      const custom = document.createElement("button");
      custom.type = "button";
      custom.textContent = "Other";
      let forceCustom = false;
      const sync = () => {
        const isPreset = presets.includes(el.value);
        const showInput = forceCustom || (!!el.value && !isPreset);
        el.classList.toggle("hiddenSelect", !showInput);
        box.querySelectorAll<HTMLButtonElement>("button[data-val]").forEach((b) =>
          b.setAttribute("aria-pressed", String(!forceCustom && b.dataset.val === el.value)),
        );
        custom.setAttribute("aria-pressed", String(showInput));
      };
      for (const val of presets) {
        const b = document.createElement("button");
        b.type = "button";
        b.dataset.val = val;
        b.textContent = val;
        b.onclick = () => {
          forceCustom = false;
          el.value = val;
          sync();
          el.dispatchEvent(new Event("input", { bubbles: true }));
          el.dispatchEvent(new Event("change", { bubbles: true }));
        };
        box.append(b);
      }
      custom.onclick = () => {
        forceCustom = true;
        if (presets.includes(el.value)) el.value = "";
        sync();
        el.focus();
      };
      box.append(custom);
      el.before(box);
      el.addEventListener("input", sync);
      el.addEventListener("invalid", (event) => {
        if (!el.classList.contains("hiddenSelect")) return;
        event.preventDefault();
        if (el !== el.form?.querySelector(":invalid")) return;
        box.scrollIntoView({ block: "center" });
        box.querySelector("button")?.focus({ preventScroll: true });
        toast("Please choose a number.");
      });
      sync();
    });
  syncPickHelpers();
  app
    .querySelectorAll<HTMLInputElement>(
      "#result input:not([type=number]):not([data-grid])",
    )
    .forEach((el) => {
      el.dataset.grid = "1";
      const box = document.createElement("details");
      box.innerHTML = "<summary>Pick names</summary><div></div>";
      for (const name of s.cast) {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = name;
        b.onclick = () => {
          const list = split(el.value);
          el.value = (
            list.includes(name)
              ? list.filter((x) => x !== name)
              : [...list, name]
          ).join(", ");
        };
        box.lastElementChild!.append(b);
      }
      el.closest("label")!.after(box);
    });
  app
    .querySelectorAll<HTMLElement>("[data-count]:not([data-grid])")
    .forEach((el) => {
      el.dataset.grid = "1";
      if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const end = +el.dataset.count!,
        start = performance.now();
      const step = (t: number) => {
        const k = Math.min(1, Math.max(0, (t - start) / 900));
        el.textContent = String(Math.round(end * k));
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
}
function syncPickHelpers() {
  const form = app.querySelector<HTMLFormElement>("#picks");
  if (!form) return;
  // Hide 4th Traitor picker unless count === "4"
  const countEl = form.querySelector<HTMLInputElement>("[name=count]");
  const o3 = form.querySelector<HTMLSelectElement>("[name=o3]");
  if (countEl && o3) {
    const show4 = countEl.value === "4";
    const wrap = o3.closest("label")?.parentElement;
    if (wrap && !wrap.classList.contains("grid")) wrap.hidden = !show4;
    if (!show4 && o3.value) {
      o3.value = "";
      const sum = o3.closest("label")?.nextElementSibling?.querySelector("summary");
      if (sum) sum.textContent = "Tap to choose";
    }
  }
  // Disable duplicate names within exclusive groups
  const groups: string[][] = [
    ["o0", "o1", "o2", "o3"],
    ["last0", "last1"],
  ];
  const target = form.querySelector<HTMLSelectElement>("[name=target]")?.value;
  if (target && form.querySelector("[name=extra]"))
    groups.push([target, "extra"]);
  for (const names of groups) {
    const selects = names
      .map((n) => form.querySelector<HTMLSelectElement>(`[name=${n}]`))
      .filter((x): x is HTMLSelectElement => !!x);
    for (const selEl of selects) {
      const taken = new Set(
        selects.filter((other) => other !== selEl && other.value).map((other) => other.value),
      );
      const box = selEl.closest("label")?.nextElementSibling;
      if (box?.tagName === "DETAILS") {
        box.querySelectorAll<HTMLButtonElement>("div button").forEach((b) => {
          const val = b.textContent === "Clear" ? "" : b.textContent || "";
          b.disabled = !!val && taken.has(val);
        });
      }
    }
  }
}
app.addEventListener("input", (ev) => {
  if ((ev.target as HTMLElement).closest("#picks")) syncPickHelpers();
});
app.addEventListener("change", (ev) => {
  if ((ev.target as HTMLElement).closest("#picks")) syncPickHelpers();
});
new MutationObserver(grids).observe(app, { childList: true, subtree: true });

// How to play: opened from header "?" or inline intro strip
const help = document.querySelector<HTMLDialogElement>("#guide")!;
function openGuide() {
  if (help.open) return;
  help.showModal();
  help.scrollTop = 0;
}
document.querySelector<HTMLButtonElement>("#help")!.onclick = () => openGuide();
const guideKey = () => "helpSeen:" + (demo ? "demo:" : "live:") + s.id;
help.onclose = () => {
  help.classList.remove("seated");
  localStorage[guideKey()] = "1";
  document.querySelector(".introStrip")?.remove();
};
help.onclick = (e) => {
  if (e.target === help) help.close();
};

// Check for a newer deployed bundle when returning to a long-open tab
const loadedScript =
  document
    .querySelector<HTMLScriptElement>('script[type="module"]')
    ?.getAttribute("src") || "";
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || demo || !loadedScript.includes("/assets/")) return;
  try {
    const html = await (
      await fetch("./index.html", { cache: "no-store" })
    ).text();
    const match = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/);
    if (match && match[1] !== loadedScript)
      toast("New version available · Refresh the page to update.");
  } catch {}
});
