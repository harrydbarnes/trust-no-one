import { chipBeats, type Beat } from "./reckoning";
import { playReveal } from "./reveal";
import { openPrediction } from "./prediction";
import { newResults, sealPhase, type Visit } from "./episodeStatus";
import { upgradeRehearsal, updateDraftFields } from "./rehearsal";
import { showTutorial, type Trial } from "./tutorials";
import { guideDeadline, guideDeck, fullRules } from "./guide";
import {
  buildRecapCard,
  download,
  drawEpisodeChart,
  exportChartPng,
  paint,
  rankByScore,
  type Card,
  type ChartHit,
  type EpisodePoint,
} from "./cards";
import { week } from "./engine";
import {standings,trophies,insights,shift} from "./trialStats";
import { additions, proposals, readDraft, readShortlist, type Feed } from "./monitor";
import {
  mergeCastPhotos,
  OFFICIAL_CAST_NAMES,
  OFFICIAL_CAST_PHOTOS,
} from "./cast";
import {
  assignCastSeats,
  buildPickPayload,
  canCatchUp,
  catchUpCutoff,
  chips,
  chipRoundLabel,
  day,
  DEFAULT_CHIP_REFRESH_EPS,
  earlyRemovalOptions,
  finalizePickTarget,
  formatRefreshEps,
  key,
  lock,
  millisToUkTime,
  normalizeChipRefreshEps,
  refund,
  refundShield,
  resolveOriginalTraitors,
  shouldShowHowToPlayReminder,
  tally,
  leagueAwards,
  twistList,
  ukDateTimeToMillis,
  type Episode,
  type PickRow,
  type Result,
  type ScoreLine,
  type TwistKey,
} from "./engine";
import { ask, askTarget, saveCard, saveInvitation } from "./experience";
let rooms: typeof import("./games") | undefined;
async function loadRooms() {
  return (rooms ??= await import("./games"));
}
let synced = "",
  syncedAt = 0,
  prefetched = false,
  loadError = false,
  chartMode: "points" | "rank" = "points",
  chartSelectedIdx = -1,
  chartHits: ChartHit[] = [],
  shareMode: "episode" | "week" | "series" | "chart" = "series",
  showCatchUp = false,
  catchUpMode = false;
const syncedGames = new Set<string>();
const closedGames = () => s.eps.some((e) => e.final && now() >= lock(e));
const activityKey = () => "activity:" + (s.leagueId || "original") + ":" + s.id;
function record(event: string) {
  try {
    localStorage[activityKey()] = JSON.stringify(
      [
        new Date().toLocaleString("en-GB") + " · " + event,
        ...JSON.parse(localStorage[activityKey()] || "[]"),
      ].slice(0, 12),
    );
  } catch {}
}
import { sfx } from "./music";
type State = {
  id: string;
  admin: boolean;
  isHost: boolean;
  isSeriesAdmin: boolean;
  leagueId: string;
  leagueName: string;
  hostName: string;
  myLeagues: Array<{
    leagueId: string;
    id: string;
    code: string;
    name?: string;
  }>;
  submitted: Record<string, string>;
  readyEpisode?: string;
  chipSubmitted: Record<string, string>;
  seen: number;
  code: string;
  eps: Episode[];
  cast: string[];
  castSeats: string[];
  castPhotos: Record<string, string>;
  chipRefreshEps: number[];
  honourCatchUp: boolean;
  approvals: Record<string, Record<string, boolean>>;
  avatars: Record<string, string>;
  avatarPhotoLocked: boolean;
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
  closed: i === 0,
  noBan: i === 0,
}));
const blank = (): State => ({
  id: "",
  admin: false,
  isHost: false,
  isSeriesAdmin: false,
  leagueId: "",
  leagueName: "Trust No One",
  hostName: "",
  myLeagues: [],
  submitted: {},
  chipSubmitted: {},
  seen: 0,
  code: "",
  eps: [],
  cast: [],
  castSeats: [],
  castPhotos: {},
  chipRefreshEps: [...DEFAULT_CHIP_REFRESH_EPS],
  honourCatchUp: false,
  approvals: {},
  avatars: {},
  avatarPhotoLocked: false,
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
      isHost: true,
      isSeriesAdmin: true,
      leagueName: "Rehearsal Round Table",
      eps: seed.map(e => ({ ...e })),
      cast: [...OFFICIAL_CAST_NAMES],
      players: ["ivy", "luke", "rose", "ted"],
    }
  : blank();
if (demo) {
  upgradeRehearsal(s, seed);
  s.castPhotos = mergeCastPhotos(s.cast, s.castPhotos);
}
let cloud: typeof import("./cloud") | undefined;
const savedPage = (() => {
  try {
    const p = sessionStorage.getItem("tno:page") || "";
    return ["Picks", "League", "Games", "Invite", "Admin"].includes(p) ? p : "Picks";
  } catch {
    return "Picks";
  }
})();
let page = savedPage,
  adminTab: "League" | "Episodes" | "Results" | "Advanced" = "League",
  attempts = 0,
  entry = "",
  directory: Record<string, any> = {},
  busy = false;
let [code, resetName, resetSecret] = (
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
let inviteInfo = {
  leagueId: "",
  leagueName: "Trust No One",
  hostName: "",
  playerCount: 0,
};
type FlowStep =
  | "home"
  | "create1"
  | "create2"
  | "create3"
  | "joinCode"
  | "invite1"
  | "invite2"
  | "invite3"
  | "invite4";
let flow: FlowStep = "home";
let signInMode = false;
let previewingInvite = false;
let selfRecoverMode = false;
let newLeagueName = "";
let justJoined: {
  name: string;
  leagueName: string;
  recoveryCode: string;
  isHost: boolean;
} | null = null;
const app = document.querySelector<HTMLElement>("#app")!;
document.querySelector("#dismissPortrait")?.addEventListener("click",()=>{
  document.getElementById("portraitTip")!.hidden=true;
});
function navigateFlow(
  mutate: () => void,
  direction?: "forward" | "backward",
) {
  const update = () => {
    mutate();
    render();
    scrollTo(0, 0);
  };
  const doc = document as Document & {
    startViewTransition?: (opts: {
      update: () => void;
      types?: string[];
    }) => { finished: Promise<void> };
  };
  if (
    !direction ||
    typeof doc.startViewTransition !== "function" ||
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
    !window.CSS?.supports?.("selector(:active-view-transition-type(forward))")
  ) {
    update();
    return;
  }
  const hdr = document.querySelector<HTMLElement>("header");
  if (hdr) hdr.style.viewTransitionName = "site-header";
  try {
    const vt = doc.startViewTransition({ update, types: [direction] });
    vt.finished.finally(() => {
      if (hdr) hdr.style.viewTransitionName = "";
    });
  } catch {
    if (hdr) hdr.style.viewTransitionName = "";
    update();
  }
}
const now = () => (demo ? s.clock : Date.now());
const aired = () => s.eps.filter((e) => lock(e) <= now()).length;
const next = () => s.eps[s.seen];
const sealed = () => s.seen < aired();
const canRevealAll = () => aired() - s.seen > 1;
const esc = (v: any) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const btn = (action: string, title: string, cls = "", ariaLabel = "") =>
  `<button type="button" data-act="${esc(action)}" class="${cls}"${ariaLabel ? ` aria-label="${esc(ariaLabel)}"` : ""}>${esc(title)}</button>`;
const submit = (title: string) => `<button class="primary">${title}</button>`;
const fieldId = (name: string) =>
  "field-" + name.replace(/[^a-zA-Z0-9_-]/g, "");
const input = (name: string, title: string, value: any = "", opts = "") => {
  const id = fieldId(name);
  const hint = name === "id" && opts.includes("username")
    ? "Use 1 to 20 letters (A to Z), numbers, hyphens or underscores. No spaces. Try Alex_B."
    : name === "pin" && opts.includes("new-password")
      ? "Choose a PIN you only use here. Keep it safe to sign in on another device."
      : "";
  return `<label for="${id}">${esc(title)}<input id="${id}" name="${name}" value="${esc(value)}" ${opts} ${hint ? 'aria-describedby="'+id+'-hint"' : ''}></label>` +
    (hint ? `<small class="joinHint" id="${id}-hint">${hint}</small>` : "");
};
const sel = (
  name: string,
  title: string,
  options: string[],
  value = "",
  required = false,
) => {
  const id = fieldId(name);
  return `<label for="${id}">${esc(title)}<select id="${id}" name="${name}" ${required ? "required" : ""}><option value="">${required ? "Choose…" : "None"}</option>${options.map((x) => `<option ${x === value ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label>`;
};
const panel = (body: string) => '<section class="panel">' + body + "</section>";
const hero = (label: string, title: string, compact = true) =>
  `<div class="hero ${compact ? "compact" : ""}"><div class="eyebrow">${label}</div><h1>${title}</h1></div>`;
const AVATAR_CRESTS: { id: string; label: string; svg: string }[] = [
  { id: "cloak", label: "Cloak", svg: '<path d="M12 3c-3.5 2-6 6-7 16h14C18 9 15.5 5 12 3zm0 4a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z"/>' },
  { id: "owl", label: "Gerald", svg: '<path d="M6 6l2 2h8l2-2v9a6 6 0 0 1-12 0V6zm3.5 5a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zm5 0a1.2 1.2 0 1 0 0 2.4 1.2 1.2 0 0 0 0-2.4zM12 13l-1.2 2h2.4L12 13z"/>' },
  { id: "dagger", label: "Dagger", svg: '<path d="M19 5l-7 7m0 0l-2-2m2 2l2 2m-2-2l-5 5-2 2 2-2 5-5m-6 1l4 4"/>' },
  { id: "shield", label: "Shield", svg: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/>' },
  { id: "chalice", label: "Chalice", svg: '<path d="M7 4h10v4a5 5 0 0 1-10 0V4zm5 9v6m-4 0h8"/>' },
  { id: "lantern", label: "Lantern", svg: '<path d="M9 5h6m-5 0V3h4v2m-6 3h8l-1 10H9L8 8zm4 2v5"/>' },
  { id: "seal", label: "Wax Seal", svg: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3.5"/>' },
  { id: "stag", label: "Stag", svg: '<path d="M12 20v-6m0 0l-4-4V5m4 9l4-4V5M8 7L5 5m11 2l3-2"/>' },
  { id: "tower", label: "Castle", svg: '<path d="M6 20V8h2v2h2V8h4v2h2V8h2v12H6zm4 0v-5h4v5"/>' },
  { id: "crown", label: "Crown", svg: '<path d="M4 17l2-9 6 4 6-4 2 9H4z"/>' },
  { id: "key", label: "Key", svg: '<circle cx="8.5" cy="12" r="3.5"/><path d="M12 12h8m-3 0v3m3-3v2"/>' },
  { id: "raven", label: "Raven", svg: '<path d="M4 16c3-7 8-10 14-10l2 2-3 2c-1 5-5 8-10 9l-3-3z"/>' },
];
const AVATAR_TINTS = ["emerald", "wine", "midnight", "bronze", "slate"] as const;
function avatarBadgeHtml(name: string, val?: string, extraClass = "") {
  const cls = "badge" + (extraClass ? " " + extraClass : "");
  if (val && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(val)) {
    return `<span class="${cls} badgePhoto"><img src="${val}" alt="" decoding="async"></span>`;
  }
  const m = val && val.match(/^crest:([a-z]+):([a-z]+)$/);
  if (m) {
    const crest = AVATAR_CRESTS.find((c) => c.id === m[1]);
    const tint = (AVATAR_TINTS as readonly string[]).includes(m[2]) ? m[2] : "emerald";
    if (crest) {
      return `<span class="${cls} badgeCrest tint-${tint}" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${crest.svg}</svg></span>`;
    }
  }
  return `<span class="${cls}">${esc(name[0]?.toUpperCase())}</span>`;
}
const badge = (name: string) =>
  avatarBadgeHtml(name, s.avatars?.[name]) +
  esc(name.charAt(0).toUpperCase() + name.slice(1));
const fmtUkShortTime = (ms: number) =>
  new Date(ms)
    .toLocaleTimeString("en-GB", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Europe/London",
    })
    .replace(":00", "")
    .replace(/\s+/g, "");
const time = (e: Episode) =>
  new Date(lock(e)).toLocaleString("en-GB", {
    timeZone: "Europe/London",
    weekday: "short",
    day: "numeric",
    month: "short",
  }) +
  " · " +
  fmtUkShortTime(lock(e)) +
  " UK";
const isShareOpen = () =>
  !!(document.getElementById("shareDialog") as HTMLDialogElement | null)?.open;
const commissionerNote = (e?: Episode) => {
  const txt = e?.note?.trim();
  return txt
    ? `<div class="commNote" role="note"><div class="eyebrow">Commissioner’s note</div><p>${esc(txt)}</p></div>`
    : "";
};
function markSynced() {
  syncedAt = Date.now();
  synced = new Date(syncedAt).toLocaleTimeString("en-GB", {
    timeZone: "Europe/London",
  });
  updateFreshnessDom();
  const el = document.getElementById("syncTime");
  if (el) el.textContent = synced;
}
function freshnessMeta() {
  const vis = visible();
  const scored = vis.filter((ep) => !!s.rs[ep.id]);
  const latest = scored[scored.length - 1];
  const seriesOver = vis.some((a) => a.final && !!s.rs[a.id]);
  const epLabel = seriesOver
    ? "Series finished"
    : latest
      ? `Ep ${latest.id}`
      : "Pre-series";
  if (demo) {
    return {
      stale: false,
      summary: `${epLabel} · Rehearsal mode`,
      detail: "Local rehearsal data stored in this browser only.",
    };
  }
  const at = syncedAt || Date.now();
  const mins = Math.max(0, Math.floor((Date.now() - at) / 60000));
  const stale = syncedAt > 0 && mins >= 15;
  const age =
    mins < 1
      ? "Synced just now"
      : mins < 60
        ? `Synced ${mins}m ago`
        : mins < 1440
          ? `Synced ${Math.floor(mins / 60)}h ago`
          : `Synced ${Math.floor(mins / 1440)}d ago`;
  const stamp = new Date(at).toLocaleString("en-GB", {
    timeZone: "Europe/London",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  return {
    stale,
    summary: `${epLabel} · ${stale ? "Last " + age.toLowerCase() : age}`,
    detail: `Live league data last synced at ${stamp} UK.`,
  };
}
function freshnessBadge() {
  const m = freshnessMeta();
  return `<details class="freshBadge${m.stale ? " is-stale" : ""}"><summary><span class="freshDot" aria-hidden="true"></span><span data-fresh-summary>${esc(m.summary)}</span></summary><p data-fresh-detail>${esc(m.detail)}</p></details>`;
}
function updateFreshnessDom() {
  const badges = document.querySelectorAll<HTMLElement>(".freshBadge");
  if (!badges.length) return;
  const m = freshnessMeta();
  badges.forEach((b) => {
    b.classList.toggle("is-stale", m.stale);
    const sum = b.querySelector("[data-fresh-summary]");
    const det = b.querySelector("[data-fresh-detail]");
    if (sum && sum.textContent !== m.summary) sum.textContent = m.summary;
    if (det && det.textContent !== m.detail) det.textContent = m.detail;
  });
}
const split = (v: string) => [
  ...new Set(
    v
      .split(/[,;\n]/)
      .map((x) => x.trim())
      .filter(Boolean),
  ),
];
let timer: any;
let activityTimer: any;
type AdminEvent = { text: string; at: number };
const adminLogKey = () => `tno_admin_log_${s.leagueId || "default"}`;
const adminUnreadKey = () => `tno_admin_unread_${s.leagueId || "default"}`;
function readAdminLog(): AdminEvent[] {
  try {
    const raw = JSON.parse(lsGet(adminLogKey()) || "[]");
    return Array.isArray(raw) ? raw.slice(0, 20) : [];
  } catch {
    return [];
  }
}
function saveAdminLog(list: AdminEvent[]) {
  try {
    localStorage.setItem(adminLogKey(), JSON.stringify(list.slice(0, 20)));
  } catch {}
}
function getAdminUnread(): number {
  return Math.max(0, Number(lsGet(adminUnreadKey()) || 0) || 0);
}
function setAdminUnread(n: number) {
  try {
    localStorage.setItem(adminUnreadKey(), String(Math.max(0, n)));
  } catch {}
}
function fmtRelTime(ts: number) {
  const diff = Math.max(0, Math.round((Date.now() - ts) / 1000));
  if (diff < 60) return "now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return `${Math.floor(diff / 86400)}d ago`;
}
function syncAdminBell() {
  const bell = document.getElementById("adminBell");
  if (!bell) return;
  const visible = !!(s.admin && !demo && s.id && !sealed());
  bell.hidden = !visible;
  if (!visible) {
    const drawer = document.getElementById("activityHistory");
    if (drawer) drawer.hidden = true;
    return;
  }
  const badge = bell.querySelector<HTMLElement>(".bellCount");
  if (badge) {
    const unread = getAdminUnread();
    badge.hidden = unread <= 0;
    badge.textContent = unread > 9 ? "9+" : String(unread);
  }
}
let historyCloseTimer: any;
function closeActivityHistory() {
  const drawer = document.getElementById("activityHistory");
  if (!drawer || drawer.hidden || drawer.classList.contains("isClosing")) return;
  if (
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    drawer.hidden = true;
    return;
  }
  drawer.classList.add("isClosing");
  clearTimeout(historyCloseTimer);
  historyCloseTimer = setTimeout(() => {
    drawer.classList.remove("isClosing");
    drawer.hidden = true;
  }, 190);
}
function renderActivityHistory() {
  const drawer = document.getElementById("activityHistory");
  if (!drawer) return;
  const list = readAdminLog();
  drawer.innerHTML =
    `<div class="historyHead"><span>League activity</span>` +
    `<div class="historyHeadActions">${list.length ? '<button type="button" data-hist-clear="1">Clear</button>' : ""}` +
    `<button type="button" data-hist-close="1">Close</button></div></div>` +
    (list.length
      ? `<div class="historyList">${list
          .map(
            (ev) =>
              `<div class="historyRow"><span>${esc(ev.text)}</span><span class="time">${esc(fmtRelTime(ev.at))}</span></div>`,
          )
          .join("")}</div>`
      : `<div class="historyEmpty">No recent updates yet.</div>`);
  drawer.querySelector("[data-hist-close]")?.addEventListener("click", () => {
    closeActivityHistory();
  });
  drawer.querySelector("[data-hist-clear]")?.addEventListener("click", () => {
    saveAdminLog([]);
    setAdminUnread(0);
    syncAdminBell();
    renderActivityHistory();
  });
}
function openActivityHistory() {
  const drawer = document.getElementById("activityHistory");
  if (!drawer) return;
  clearTimeout(historyCloseTimer);
  drawer.classList.remove("isClosing");
  setAdminUnread(0);
  syncAdminBell();
  renderActivityHistory();
  drawer.hidden = false;
  const toastEl = document.getElementById("activityToast");
  if (toastEl) toastEl.hidden = true;
}
function pushAdminEvent(text: string) {
  if (!s.admin) return;
  const list = readAdminLog();
  list.unshift({ text, at: Date.now() });
  saveAdminLog(list);
  const drawer = document.getElementById("activityHistory");
  if (!drawer || drawer.hidden) {
    setAdminUnread(getAdminUnread() + 1);
  } else {
    renderActivityHistory();
  }
  syncAdminBell();
  const el = document.getElementById("activityToast");
  if (!el) return;
  el.replaceChildren();
  const span = document.createElement("span");
  span.className = "actText";
  span.textContent = text;
  const viewBtn = document.createElement("button");
  viewBtn.type = "button";
  viewBtn.className = "actView";
  viewBtn.textContent = "View";
  viewBtn.addEventListener("click", () => openActivityHistory());
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "actClose";
  closeBtn.setAttribute("aria-label", "Dismiss");
  closeBtn.textContent = "×";
  closeBtn.addEventListener("click", () => {
    clearTimeout(activityTimer);
    el.hidden = true;
  });
  el.append(span, viewBtn, closeBtn);
  el.hidden = false;
  clearTimeout(activityTimer);
  activityTimer = setTimeout(() => {
    el.hidden = true;
  }, 5500);
}
declare const __APP_BUILD__: string;
type ErrorCtx = {
  action?: string;
  ep?: string;
  mode?: string;
  chip?: string;
  target?: string;
};
let lastErrorCtx: ErrorCtx = {};

function appBuildId(): string {
  try {
    return typeof __APP_BUILD__ === "string" && __APP_BUILD__ ? __APP_BUILD__ : "dev";
  } catch {
    return "dev";
  }
}
function deviceSummary(): string {
  const ua = navigator.userAgent || "";
  const os = /Android/i.test(ua)
    ? "Android"
    : /iPhone|iPad|iPod/i.test(ua)
      ? "iOS"
      : /Mac OS X/i.test(ua)
        ? "macOS"
        : /Windows/i.test(ua)
          ? "Windows"
          : /Linux/i.test(ua)
            ? "Linux"
            : "Unknown OS";
  const browser = /Edg\//i.test(ua)
    ? "Edge"
    : /Firefox\//i.test(ua)
      ? "Firefox"
      : /Chrome\//i.test(ua) && !/Edg\//i.test(ua)
        ? "Chrome"
        : /Safari\//i.test(ua)
          ? "Safari"
          : "Browser";
  return `${os} ${browser}`;
}
function ukTimestampNow(): string {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/London",
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(new Date());
    return `${parts} UK`;
  } catch {
    return new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC";
  }
}
function buildErrorReport(err: any, ctx: ErrorCtx) {
  const code = String(err?.code || "client-error");
  const rawMsg = String(err?.message || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const player = s.id ? cap(s.id) : "Not signed in";
  const leagueType = s.leagueId ? "private" : "legacy";
  const league = s.leagueName ? `${s.leagueName} (${leagueType})` : `${leagueType} league`;
  const action = ctx.action || `On ${page} page`;
  const seenVal = s.id ? String(s.seen ?? 0) : "n/a";
  const detailParts = [
    ctx.ep ? `Ep ${ctx.ep}` : `Page: ${page}`,
    `seen: ${seenVal}`,
    ...(ctx.mode ? [`mode: ${ctx.mode}`] : []),
  ];
  const issueText =
    rawMsg && !rawMsg.toLowerCase().includes(code.toLowerCase())
      ? `${code} (${rawMsg})`
      : code;
  const rows: Array<[string, string]> = [
    ["Player", player],
    ["League", league],
    ["Action", action],
    ["Issue", issueText],
    ["App / Time", `${appBuildId()} · ${ukTimestampNow()}`],
    ["Details", detailParts.join(" · ")],
    ...(ctx.chip !== undefined || ctx.target !== undefined
      ? [["Chip / Target", `${ctx.chip || "None"} / ${ctx.target || "(blank)"}`] as [string, string]]
      : []),
    ["Connection", `${navigator.onLine ? "Online" : "Offline"} (${deviceSummary()})`],
  ];
  const lines = [
    "Hey Harry, I hit an issue on Trust No One:",
    "",
    ...rows.map(([k, v]) => `${k}: ${v}`),
  ];
  return { rows, text: lines.join("\n") };
}
async function copyReportText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.append(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}
function openErrorReportDialog(report: { rows: Array<[string, string]>; text: string }) {
  document.getElementById("reportDialog")?.remove();
  const dlg = document.createElement("dialog");
  dlg.id = "reportDialog";
  dlg.className = "reportDialog";
  dlg.setAttribute("aria-labelledby", "reportTitle");
  dlg.innerHTML =
    `<div class="reportEyebrow">Report an issue</div>` +
    `<h2 id="reportTitle">Hold tight</h2>` +
    `<p class="reportLead">Your picks are still saved as a draft on this device. Send these basic details so Harry can take a quick look.</p>` +
    `<div class="reportBox">${report.rows
      .map(
        ([k, v]) =>
          `<div class="reportRow"><span>${esc(k)}</span><strong${k === "Issue" ? ' class="reportIssue"' : ""}>${esc(v)}</strong></div>`,
      )
      .join("")}</div>` +
    `<p class="reportPrivacy">No PINs, invite codes, or your actual picks are included.</p>` +
    `<div class="reportActions">` +
    `<button type="button" class="primary" data-report-share="1">Send this to Harry on WhatsApp</button>` +
    `<div class="reportSubActions">` +
    `<button type="button" class="quiet" data-report-copy="1">Copy details</button>` +
    `<button type="button" class="quiet" data-report-close="1">Close</button>` +
    `</div></div>`;
  const close = () => {
    dlg.close();
    dlg.remove();
  };
  dlg.querySelector("[data-report-close]")?.addEventListener("click", close);
  dlg.addEventListener("cancel", () => dlg.remove());
  dlg.addEventListener("click", (ev) => {
    if (ev.target === dlg) close();
  });
  dlg.querySelector("[data-report-copy]")?.addEventListener("click", async () => {
    const ok = await copyReportText(report.text);
    toast(ok ? "Details copied. Paste into WhatsApp." : "Copy unavailable. Please select the details above.");
  });
  dlg.querySelector("[data-report-share]")?.addEventListener("click", async () => {
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text: report.text });
        close();
        return;
      } catch (shareErr: any) {
        if (shareErr?.name === "AbortError") return;
      }
    }
    const ok = await copyReportText(report.text);
    toast(ok ? "Details copied. Paste into WhatsApp." : "Share unavailable. Please copy the details above.");
  });
  document.body.append(dlg);
  dlg.showModal();
}
function hideErrorStrip() {
  const strip = document.getElementById("errorStrip");
  if (!strip) return;
  strip.hidden = true;
  strip.replaceChildren();
}
function showErrorStrip(
  msg: string,
  actionLabel = "Dismiss",
  onAction?: () => void,
  secondaryLabel?: string,
  onSecondary?: () => void,
) {
  const strip = document.getElementById("errorStrip");
  if (!strip) return;
  strip.replaceChildren();
  const span = document.createElement("span");
  span.className = "stripMsg";
  span.textContent = msg;
  const actions = document.createElement("div");
  actions.className = "stripActions";
  if (secondaryLabel && onSecondary) {
    const secBtn = document.createElement("button");
    secBtn.type = "button";
    secBtn.className = "stripShareBtn";
    secBtn.textContent = secondaryLabel;
    secBtn.addEventListener("click", () => onSecondary());
    actions.append(secBtn);
  }
  const btnEl = document.createElement("button");
  btnEl.type = "button";
  btnEl.textContent = actionLabel;
  btnEl.addEventListener("click", () => {
    hideErrorStrip();
    if (onAction) onAction();
  });
  actions.append(btnEl);
  strip.append(span, actions);
  strip.hidden = false;
}
function isErrorToastMsg(msg: string) {
  return /^(Could not|Couldn’t|Couldn't|Sign-in failed|Offline|Live sync paused|Still saving)/i.test(
    msg,
  );
}
function toast(msg: string) {
  const box = document.getElementById("toast")!;
  if (!msg) {
    box.textContent = "";
    clearTimeout(timer);
    return;
  }
  if (isErrorToastMsg(msg)) {
    const isReconnect = /live sync paused/i.test(msg);
    showErrorStrip(msg, isReconnect ? "Reconnect" : "Dismiss", isReconnect ? () => location.reload() : undefined);
    return;
  }
  box.textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => (box.textContent = ""), 2800);
}
function friendlyErrorMessage(err: any): string {
  const code = String(err?.code || "");
  if (code.includes("auth/")) {
    return "Sign-in failed. Check your PIN or try again later.";
  }
  if (!navigator.onLine || code === "unavailable") {
    return "You look offline. Check your signal and try again. Your draft is safe.";
  }
  if (code === "deadline-exceeded") {
    return "That took too long. Check your signal and try again.";
  }
  if (code === "permission-denied") {
    return "Could not save or load right now. If you were saving picks, your draft is still safe.";
  }
  if (code) {
    return "Could not save or load. Check your connection and try again.";
  }
  return err?.message || "Something went wrong. Please try again.";
}
async function run(fn: () => Promise<any>) {
  if (busy) {
    toast("Still saving or loading. Please try again in a moment.");
    return;
  }
  busy = true;
  lastErrorCtx = {};
  try {
    await fn();
  } catch (err: any) {
    console.error(err);
    const report = buildErrorReport(err, lastErrorCtx);
    showErrorStrip(
      friendlyErrorMessage(err),
      "Dismiss",
      undefined,
      "Share details",
      () => openErrorReportDialog(report),
    );
  } finally {
    busy = false;
  }
}
async function withFormProgress<T>(
  f: HTMLFormElement,
  loadingLabel: string,
  work: (setStatus: (label: string) => void) => Promise<T>,
  timeoutMs = 25000,
): Promise<T> {
  const runId = String((Number(f.dataset.progressId || "0") || 0) + 1);
  f.dataset.progressId = runId;
  const isCurrent = () => f.isConnected && f.dataset.progressId === runId;
  const btnEl = f.querySelector<HTMLButtonElement>(
    'button.primary, button[type="submit"], button:not([type])',
  );
  const origLabel = btnEl?.dataset.origLabel || btnEl?.textContent || "";
  if (btnEl && !btnEl.dataset.origLabel) btnEl.dataset.origLabel = origLabel;
  let statusEl = f.querySelector<HTMLElement>(".formStatus");
  if (!statusEl) {
    statusEl = document.createElement("div");
    statusEl.className = "formStatus";
    statusEl.setAttribute("role", "status");
    statusEl.setAttribute("aria-live", "polite");
    f.appendChild(statusEl);
  }
  const setStatus = (label: string) => {
    if (!isCurrent()) return;
    if (statusEl) {
      statusEl.className = "formStatus is-loading";
      statusEl.setAttribute("role", "status");
      statusEl.innerHTML = `<span class="spinner" aria-hidden="true"></span> ${esc(label)}`;
    }
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.textContent = label;
    }
  };
  f.setAttribute("aria-busy", "true");
  setStatus(loadingLabel);
  let timedOut = false;
  let hardTimerId: ReturnType<typeof setTimeout> | undefined;
  const slowTimer = setTimeout(() => {
    if (!isCurrent() || !statusEl) return;
    statusEl.className = "formStatus is-slow";
    statusEl.setAttribute("role", "status");
    statusEl.innerHTML = `<span>Taking longer than usual… Check your signal, or retry below.</span> <button type="button" class="quiet" data-retry-form>Retry</button>`;
    statusEl
      .querySelector("[data-retry-form]")
      ?.addEventListener("click", () => {
        if (!isCurrent()) return;
        clearTimeout(hardTimerId);
        busy = false;
        f.dataset.progressId = String(Number(runId) + 1);
        f.requestSubmit();
      });
  }, 6000);
  const hardTimer = new Promise<never>((_, reject) => {
    hardTimerId = setTimeout(() => {
      if (!isCurrent()) return;
      timedOut = true;
      reject(
        Error(
          "Connection timed out. Check your signal or switch off Private Browsing and try again.",
        ),
      );
    }, timeoutMs);
  });
  try {
    const result = await Promise.race([work(setStatus), hardTimer]);
    clearTimeout(slowTimer);
    clearTimeout(hardTimerId);
    if (isCurrent() && statusEl) {
      statusEl.replaceChildren();
      statusEl.className = "formStatus";
    }
    return result;
  } catch (err: any) {
    clearTimeout(slowTimer);
    clearTimeout(hardTimerId);
    if (isCurrent() && statusEl) {
      const msg = err?.code?.includes("auth/")
        ? "Sign-in failed. Check your PIN and try again."
        : err?.code
          ? "Could not reach the server. Check your connection and try again."
          : err?.message || "Something went wrong. Please try again.";
      statusEl.className = "formStatus is-error";
      statusEl.setAttribute("role", "alert");
      statusEl.innerHTML = `<span>${esc(msg)}</span> <button type="button" class="quiet" data-retry-form>Try again</button>`;
      statusEl
        .querySelector("[data-retry-form]")
        ?.addEventListener("click", () => {
          if (!isCurrent()) return;
          if (timedOut) busy = false;
          f.requestSubmit();
        });
    }
    throw err;
  } finally {
    clearTimeout(slowTimer);
    clearTimeout(hardTimerId);
    if (isCurrent()) {
      f.removeAttribute("aria-busy");
      if (btnEl) {
        btnEl.disabled = false;
        btnEl.textContent = origLabel;
      }
    }
  }
}
function formatLockCountdown(ms: number) {
  const diff = Math.max(0, ms - now());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (days > 0)
    return `${days} day${days === 1 ? "" : "s"}, ${hours} hour${hours === 1 ? "" : "s"}`;
  if (hours > 0)
    return `${hours} hour${hours === 1 ? "" : "s"}, ${mins} min${mins === 1 ? "" : "s"}`;
  return `${Math.max(1, mins)} min${mins === 1 ? "" : "s"}`;
}
function fmtLockTime(ms: number) {
  const d = new Date(ms);
  const time = d
    .toLocaleTimeString("en-GB", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "Europe/London",
    })
    .replace(":00", "")
    .replace(/\s+/g, "");
  const date = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Europe/London",
  });
  return `${time} UK on ${date}`;
}

function join() {
  if (loadError) {
    return (
      hero("The Traitors · Series 5", "Couldn’t connect", true) +
      `<div class="join">${panel(
        `<p>We couldn’t reach your league right now. Check your connection and try again. Your seat and picks are safe.</p>
        <div class="stack">${btn("retryLoad", "Try again", "primary")}</div>`,
      )}</div>`
    );
  }
  const inApp =
    !demo &&
    /FBAN|FBAV|Instagram|WhatsApp|Messenger|Line\//i.test(navigator.userAgent);
  const inAppBanner = inApp
    ? '<div class="inAppNote"><strong>In an app browser?</strong> Tap ⋯ → <strong>Open in Safari or Chrome</strong> to stay signed in.</div>'
    : "";

  // Rehearsal quick-entry
  if (demo) {
    return (
      hero("Rehearsal · simulated results", "Trust No One", false) +
      `<div class="join">${panel(
        `<h2>Enter the rehearsal castle</h2><p>Practise making predictions, playing chips, and revealing results with the official cast and simulated outcomes.</p>
        <form id="join" method="post">${input("id", "Display name", entry, 'required pattern="[A-Za-z0-9_\\-]{1,20}" maxlength="20" autocomplete="username"')}${submit("Enter rehearsal")}</form>`,
      )}${btn("exit", "Leave rehearsal", "quiet")}</div>`
    );
  }

  // Screen 4: Successful entry (both league creation step 3 & invitation join step 4)
  if (justJoined && (flow === "create3" || flow === "invite4")) {
    const upcoming = s.eps.find((e) => lock(e) > now());
    const catchingUp = sealed();
    const isHostFlow = flow === "create3";
    const nextAction = catchingUp
      ? "Catch up on episodes"
      : upcoming ? "Make my predictions" : "View league";
    const recovery = justJoined.recoveryCode;
    const recoveryBox = recovery
      ? `<div class="recoveryBox">
          <div class="eyebrow">Keep your recovery code private</div>
          <code class="recoveryCode">${esc(recovery)}</code>
          <p>Take a screenshot, copy the code or save the card now.<br>Use it to reset a forgotten PIN or sign in on another device.</p>
          <div class="row">${btn("copyRecovery:" + recovery, "Copy code", "quiet")}${btn("recoveryCard", "Save card", "quiet")}</div>
        </div>`
      : "";
    const guidance = catchingUp
      ? `<p>Break the seal after watching each episode.${closedGames() ? "" : " Daily games are open while you catch up."}</p>
         ${canRevealAll() ? "<p>Watched them all? Choose <strong>I’m fully caught up</strong> on the next screen and confirm to reveal all results.</p>" : ""}`
      : upcoming
        ? `<p>Episode ${esc(upcoming.id)} locks in <strong>${formatLockCountdown(lock(upcoming))}</strong>.</p>`
        : "";
    if (isHostFlow) preloadInviteImage();
    const avatarPrompt = `<div class="avatarPromptCard">
        <div class="avatarPromptLeft">${avatarBadgeHtml(s.id, s.avatars?.[s.id])}<div><strong>Your look in the league</strong><small>Optional · pick a crest or photo</small></div></div>
        ${btn("editAvatar", "Choose", "quiet avatarPromptBtn")}
      </div>`;
    return (
      hero(esc(justJoined.leagueName), "You’re in!", true) +
      `<div class="join">${panel(
        recoveryBox + guidance + avatarPrompt + btn("enterGame", nextAction, "primary") +
        (isHostFlow ? `<div class="stack">${btn("share", "Share invitation")}${btn("copy", "Copy invite link", "quiet")}</div>` : "")
      )}</div>`
    );
  }

  // Step 1: Name your league
  if (flow === "create1") {
    return (
      hero(
        "Create a private league · Step 1 of 2",
        "Gather your Faithful",
        true,
      ).replace('class="hero compact"', 'class="hero compact flowStepHero"') +
      `<div class="join">${panel(
        `<p>Give your private league a name. You’ll get a private invite link to share with friends immediately.</p>
        <form id="createStep1" method="post">${input("leagueName", "League name", newLeagueName, 'required maxlength="60" placeholder="The Castle Round Table"')}${submit("Continue")}</form>
        ${btn("flow:home", s.id ? "← Back to league" : "← Back", "quiet")}`,
      )}</div>`
    );
  }

  // Step 2: Create your player (host)
  if (flow === "create2") {
    return (
      hero("Create a private league · Step 2 of 2", esc(newLeagueName), true) +
      `<div class="join">${panel(
        `<h2>Create your player</h2>
        <p>You’ll automatically become the host of <strong>${esc(newLeagueName)}</strong> so you can invite friends and manage members. Official cast, deadlines and results are updated centrally (automatically or by an admin), so you just invite friends and play.</p>
        ${cloud?.signedIn() ? `<p class="draftNote"><small>You’re already signed in on this device. Your existing PIN works for this league too.</small></p>` : ""}
        <form id="createStep2" method="post">
        ${input("id", "Your display name", entry, 'required pattern="[A-Za-z0-9_\\-]{1,20}" maxlength="20" autocomplete="username" placeholder="e.g. Alex"')}
        ${cloud?.signedIn() ? "" : input("pin", "Choose a PIN · 4 to 6 digits", "", 'required type="password" inputmode="numeric" enterkeyhint="done" pattern="[0-9]*" minlength="4" maxlength="6" autocomplete="new-password"')}
        ${cloud?.signedIn() ? "" : `<details class="pinInfo"><summary>Why do I need a PIN?</summary><p>Your PIN lets you sign back in on any device. It’s converted into a secure password on your device before signing in, so nobody else can see it. You’ll also get a personal recovery code.</p></details>`}
        ${submit("Create league")}</form>
        ${btn("flow:create1", "← Back", "quiet")}`,
      )}</div>`
    );
  }

  // Join by invite code / Returning player lookup
  if (flow === "joinCode") {
    return (
      hero(
        "The Traitors · Series 5",
        signInMode ? "Return to your league" : "Join or sign in",
        true,
      ).replace('class="hero compact"', 'class="hero compact flowStepHero"') +
      `<div class="join">${panel(
        `<p>${signInMode ? "Paste your league’s invitation link or code to sign back in." : "Paste the invitation link or code your host shared with you to join or sign back in."}</p>
        <form id="enterCode" method="post">${input("code", "Invitation link or code", "", 'required placeholder="Paste link or code…"')}${submit("Continue")}</form>
        ${btn("flow:home", "← Back", "quiet")}`,
      )}</div>`
    );
  }

  // Invitation Screen 1: Personalised invitation with wax seal

  if (flow === "invite1" && code) {
    return `${inAppBanner}<div id="castle"></div><div class="join">${previewingInvite ? btn("exitPreview", "← Back to league", "quiet") : btn("signInDirect", "Already playing? Sign in", "quiet")} <span id="filmFallback" hidden>${btn("openGate", "Continue without the film", "quiet")}</span></div>`;
  }

  // Invitation Screen 2: How it works (skippable)
  if (flow === "invite2" && code) {
    return hero(esc(inviteInfo.leagueName), "How to play", true) +
      `<div class="join inviteLesson">${panel(
        lesson(true) +
        '<div class="skipGuide">' +
        (previewingInvite
          ? btn("exitPreview", "← Back to league", "primary")
          : btn("flow:invite3", "Take my seat", "quiet") + btn("signInDirect", "Sign in", "quiet")) +
        '</div>'
      )}</div>`;
  }

  // Invitation Screen 3: Join the league / Sign in / Self-service recovery
  if (flow === "invite3" && code) {
    const returning = !recovering && (signInMode || !!directory[entry]?.login);
    const attachRecovery =
      selfRecoverMode &&
      cloud?.signedIn() &&
      (s.leagueId || "") !== inviteInfo.leagueId;
    const reusePin =
      (cloud?.signedIn() && !returning && !recovering && !selfRecoverMode) ||
      attachRecovery;
    const leagueLabel = inviteInfo.leagueName || "the league";
    return (
      hero(
        esc(leagueLabel),
        recovering || selfRecoverMode
          ? "Reset your PIN"
          : returning
            ? "Welcome back"
            : "Take your seat",
        true,
      ) +
      `<div class="join">${panel(
        `${inAppBanner}${!returning && !recovering && !selfRecoverMode ? "<small>Step 3 of 4 · Your player</small>" : ""}
        ${
          returning && !recovering && !selfRecoverMode
            ? `<p>Tap your name below and enter your PIN.</p>
               <div class="chips">${Object.keys(directory)
                 .map((i) =>
                   btn("name:" + i, cap(i), entry === i ? "active" : ""),
                 )
                 .join("")}</div>`
            : !recovering && !selfRecoverMode
              ? `<p>What should we call you?</p>`
              : `<p>${selfRecoverMode ? "Enter your name and saved recovery code" + (attachRecovery ? "." : ", plus a new PIN.") : "Choose a new PIN to regain access to your seat."}${attachRecovery ? " This attaches the league to your current sign-in." : ""}</p>`
        }
        <form id="join" method="post">
          ${input("id", "Display name", entry, 'required pattern="[A-Za-z0-9_\\-]{1,20}" maxlength="20" autocomplete="username" ' + (recovering || (returning && entry) ? "readonly" : ""))}
          ${selfRecoverMode ? input("recoveryCode", "Recovery code", "", 'required placeholder="XXXX-XXXX-XXXX-XXXX" autocomplete="off"') : ""}
          ${reusePin ? `<p>${attachRecovery ? "Your current sign-in and PIN will be used for this league." : "Your existing PIN works for this league too."}</p>` : input("pin", returning && !selfRecoverMode && !recovering ? "Your game PIN" : "Choose a PIN · 4 to 6 digits", "", 'required type="password" inputmode="numeric" enterkeyhint="done" pattern="[0-9]*" minlength="4" maxlength="6" autocomplete="' + (returning && !selfRecoverMode && !recovering ? "current-password" : "new-password") + '"')}
          ${reusePin ? "" : `<details class="pinInfo"><summary>Why do I need a PIN?</summary><p>Use a PIN you don’t use anywhere else. It’s converted into a secure password on your device before signing in, so your host and other players can’t see it. This browser keeps you signed in.</p></details>`}
          ${submit(
            attachRecovery
              ? "Attach league"
              : recovering || selfRecoverMode
                ? "Save new PIN"
                : returning
                  ? "Sign in"
                  : "Join " + esc(leagueLabel),
          )}
        </form>
        <div class="joinLinks">
          ${
            !recovering
              ? returning
                ? btn("toggleSignIn", "New player? Join the league", "quiet") +
                  " " +
                  btn(
                    "toggleSelfRecover",
                    selfRecoverMode
                      ? "Use PIN instead"
                      : "Forgot PIN? Use recovery code",
                    "quiet",
                  )
                : btn("toggleSignIn", "Already playing? Sign in", "quiet")
              : ""
          }
        </div>`,
      )}
      ${btn("flow:home", "← All options", "quiet")}</div>`
    );
  }

  // Default: Contextual Homepage (when visiting without an invite)
  return (
    hero("The Traitors · Series 5", "Trust No One", false) +
    `<div class="join">${panel(
      `<h2 class="homeWelcome">The Traitors Fantasy League</h2>
      <p class="tagline">Predict banishments and murders.<br>Outwit your friends.</p>
      <div class="stack">
        ${cloud ? btn("flow:create1", "Create a league", "primary") : ""}
        ${cloud ? btn("flow:joinCode", code ? "Join a league" : "Join or sign in") : ""}
      </div>
      <div class="homeLinks">
        ${btn("help", "How to play", "quiet")} · ${btn("rules", "Full rules", "quiet")}
      </div>
      <div class="rehearseLink">${btn("demo", "Try a rehearsal league", "quiet")}
      </div>
      ${cloud && code ? `<div class="homeReturn">${btn("returnLeague", "Already playing? Return to your league", "quiet")}</div>` : ""}`,
    )}</div>`
  );
}
const visible = () => s.eps.slice(0, s.seen);
let cached: ReturnType<typeof tally> | undefined;
const seatOrder = () => (s.castSeats?.length ? s.castSeats : s.cast);
const scores = () =>
  (cached ??= tally(
    s.players,
    visible(),
    s.ps,
    s.rs,
    s.games,
    day(now()),
    seatOrder(),
    { includeCatchUp: showCatchUp, approvals: s.approvals || {} },
  ));
const isCatchUpApproved = (epId: string, pid: string) =>
  !!s.ps[epId]?.[pid]?.catchUp && !!s.approvals?.[epId]?.[pid];
const hasUnapprovedCatchUp = () =>
  visible().some((ep) =>
    Object.entries(s.ps[ep.id] || {}).some(
      ([pid, row]) => !!row?.catchUp && !isCatchUpApproved(ep.id, pid),
    ),
  );
const canSubmitCatchUp = (ep?: Episode) =>
  !!(
    ep &&
    s.honourCatchUp &&
    canCatchUp(ep, s.eps, now(), true) &&
    (!s.ps[ep.id]?.[s.id] || s.ps[ep.id]?.[s.id]?.catchUp)
  );
function catchUpRowBadge(i: string, row: ReturnType<typeof scores>[string]) {
  if (!row) return "";
  const fmtPts = (v: number) => (v > 0 ? "+" : "") + v;
  const hasUnapprovedCounted =
    showCatchUp &&
    row.catchUpEps.some((epId) => !isCatchUpApproved(epId, i));
  if (hasUnapprovedCounted) {
    return ` <span class="modTag">Catch-up · ${fmtPts(row.catchUpPts)}</span>`;
  }
  if (row.catchUpApprovedEps.length) {
    return ` <span class="modTag catchUpApproved">Catch-up (approved) · ${fmtPts(row.catchUpApprovedPts)}</span>`;
  }
  return "";
}
function lsGet(k: string, fallback = "") {
  try {
    return localStorage.getItem(k) ?? fallback;
  } catch {
    return fallback;
  }
}
function lsSet(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {}
}
const remaining = () => {
  const out = new Set<string>();
  for (const e of visible()) {
    const r = s.rs[e.id];
    if (!r) continue;
    for (const n of r.returned || []) out.delete(n);
    for (const n of [...r.ban, ...r.kill, ...r.departed]) out.add(n);
  }
  return s.cast.filter((x) => !out.has(x));
};
const empty = (): PickRow => ({
  ban: "",
  kill: "",
  extra: "",
  offer: "",
  shield: "",
  chip: "",
  rival: "",
  personalShield: false,
  target: "ban",
  original: [],
  count: "" as any,
  removed: "" as any,
  side: "Faithful",
  stake: 0,
  last: [],
  earlyRemoval: "",
  secretPair: "",
  plainSight: "",
  anyRecruit: "",
  shieldBlock: "",
  secretTraitor: "",
  dice: [],
});
const redacted = () =>
  '<span class="redacted" role="img" aria-label="Hidden until revealed" title="Hidden until revealed">██████</span>';
const earlyRemovalLabel = (v?: string) =>
  earlyRemovalOptions.find((o) => o.value === v)?.label || v || "";
const twistLabel = (k: string) =>
  k === "earlyExit"
    ? "Early removal occurred"
    : k === "earlyReturn"
      ? "Early-removed player returned"
      : twistList.find((t) => t.key === k)?.short || k;
function twistEpisode(k: string) {
  for (const a of visible()) {
    const res = s.rs[a.id];
    if (!res) continue;
    if (res.twists?.includes(k)) return a.id;
  }
  return "";
}
function twistOutcome(k: TwistKey) {
  if (k === "earlyRemoval") {
    const retEp = twistEpisode("earlyReturn");
    if (retEp) return "Removed & returns · Ep " + retEp;
    const fin = visible().find((a) => a.final && s.rs[a.id]);
    if (fin) {
      return twistEpisode("earlyExit")
        ? "Removed & doesn’t return"
        : "Nobody removed early";
    }
    return "";
  }
  const ep = twistEpisode(k);
  if (ep) return "Yes · Ep " + ep;
  const fin = visible().find((a) => a.final && s.rs[a.id]);
  if (fin) return "No";
  return "";
}
const info = [
  "Double one pick. Lose 5 if wrong.",
  "Pick two names for murder or banishment. Either earns 7 instead of 10.",
  "Get both banishment and murder right for a +20 bonus (40 pts, plus any rare bonuses).",
  "Gain 5 if you get the banishment right and your rival gets it wrong. If they skip, you get the chip back.",
  "Choose one rival. Get either departure right to halve their positive episode score (capped at 15 pts lost, rounded in their favour). Once per series.",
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
  "picks:" + (demo ? "demo" : s.leagueId || "legacy") + ":" + s.id + ":" + e.id;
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
  if (!d.fields || now() >= lock(e) || now() >= d.expires) {
    clearDraft(e);
    return;
  }
  if (demo) updateDraftFields(d.fields, e, s.cast);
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
function restoreOrigGrid(form: HTMLFormElement) {
  const grid = form.querySelector(".origGrid");
  if (!grid && !form.querySelector(".diceBox")) return;
  const rawCount = Number(
    form.querySelector<HTMLInputElement>('input[name="count"]')?.value || 3,
  );
  const count = Math.min(5, Math.max(1, rawCount || 3));
  const countInput = form.querySelector<HTMLInputElement>('input[name="count"]');
  if (countInput) countInput.value = String(count);
  form.querySelectorAll<HTMLButtonElement>("[data-orig-count]").forEach((b) => {
    const active = +b.dataset.origCount! === count;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  const dice = (form.querySelector<HTMLInputElement>('[name="dice"]')?.value || "")
    .split(",").map(Number).filter(n => Number.isInteger(n) && n >= 1 && n <= 30);
  if (!grid) {
    renderDiceDisplay(form, dice);
    const roll = form.querySelector<HTMLButtonElement>("[data-roll-dice]");
    if (roll && dice.length) roll.textContent = "🎲 Re-roll seats";
    return;
  }
  const selected = [0, 1, 2, 3, 4]
    .map(
      (i) =>
        form.querySelector<HTMLInputElement>(`input[name="o${i}"]`)?.value ||
        "",
    )
    .filter(Boolean)
    .slice(0, count);
  const selectedSet = new Set(selected);
  form.querySelectorAll<HTMLButtonElement>("[data-orig-pick]").forEach((b) => {
    const active = selectedSet.has(b.dataset.origPick || "");
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  syncOrigGrid(form);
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
      if (field instanceof HTMLInputElement && field.type === "checkbox")
        field.checked = Object.hasOwn(d.fields, field.name);
      else if (Object.hasOwn(d.fields, field.name))
        field.value = d.fields[field.name];
    }
  }
  fill(form);
  // A draft may have been rolled before the cast appeared.
  if (d?.fields.dice && !("o0" in d.fields) && form.querySelector(".origGrid")) {
    const rolled = resolveOriginalTraitors({
      ...empty(), count: Number(d.fields.count), dice: d.fields.dice.split(",").map(Number),
    }, seatOrder());
    rolled.names.forEach((name, i) => {
      const field = form.querySelector<HTMLInputElement>("input[name=o" + i + "]");
      if (field) field.value = name;
    });
  }
  restoreOrigGrid(form);
  extras();
  const chipVal = form.querySelector<HTMLInputElement>('input[name="chip"]')?.value || "";
  form.querySelectorAll<HTMLButtonElement>("[data-chip-pick]").forEach((b) => {
    const on = b.dataset.chipPick === chipVal;
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
  });
  const shieldOn =
    form.querySelector<HTMLInputElement>('input[name="personalShield"]')?.value === "1";
  const shieldBtn = form.querySelector<HTMLButtonElement>("[data-shield-toggle]");
  if (shieldBtn) {
    shieldBtn.classList.toggle("active", shieldOn);
    shieldBtn.setAttribute("aria-pressed", String(shieldOn));
  }
  for (const fieldName of ["shield", "offer"] as const) {
    const val = form.querySelector<HTMLInputElement>(`input[name="${fieldName}"]`)?.value || "";
    const block = form.querySelector<HTMLElement>(`.optPickBlock[data-opt-field="${fieldName}"]`);
    if (!block) continue;
    const hasVal = !!val;
    block.classList.toggle("isOpen", hasVal);
    const bodyEl = block.querySelector<HTMLElement>(".optPickBody");
    if (bodyEl) bodyEl.inert = !hasVal;
    block.querySelector<HTMLButtonElement>("[data-opt-toggle]")?.setAttribute("aria-expanded", String(hasVal));
    block.querySelectorAll<HTMLButtonElement>("[data-opt-yesno]").forEach((btn) => {
      const active = (btn.dataset.optYesno === "yes") === hasVal;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    block.querySelectorAll<HTMLButtonElement>("[data-single-pick]").forEach((b) => {
      const on = b.dataset.singleName === val;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const cnt = block.querySelector<HTMLElement>(`[data-single-count="${fieldName}"]`);
    if (cnt)
      cnt.textContent =
        val ||
        (fieldName === "offer"
          ? "Optional · +20 right, −5 wrong"
          : "Optional · +5 right, 0 on miss");
  }
  const box = form.querySelector("#extras");
  if (box) fill(box);
  editing = !!d;
  if (d) {
    form.dataset.storage = drafts.has(draftKey(e)) ? "tab" : "device";
    if (d.base !== basePicks(e))
      toast("Your saved picks changed. Review this draft before updating.");
  }
  setupSteps(d?.step);
  updateReviewPanel(form);
}
function summary(e: Episode, p: PickRow) {
  const row = (label: string, value: string, raw = false) =>
    value
      ? '<div class="row line"><span>' +
        label +
        "</span><strong>" +
        (raw ? value : esc(value)) +
        "</strong></div>"
      : "";
  return panel(
    '<div class="eyebrow receipt" role="status">Episode ' +
      e.id +
      " · Sealed ✓</div>" +
      "<h2>Your predictions are sealed</h2>" +
      `<p>You can edit until <strong>${esc(fmtLockTime(lock(e)))}</strong>.</p>` +
      row("Banished", e.noBan ? "Closed" : p.ban) +
      row("Murdered", e.closed ? "Closed" : p.kill) +
      row("Recruitment", p.offer) +
      row("Shield", p.shield || "") +
      (e.final
        ? row("All In", p.side + " · " + p.stake + " pts") +
          row("Prize winners", p.last.join(", ")) +
          row("Chips", "No chips or Safe Passage in the Final.")
        : e.noBan && e.closed
          ? ""
          : row("Chip", p.chip || "None") +
            row(
              "Applied to",
              ["Dagger", "Split Vote"].includes(p.chip) ? labels[p.target] : "",
            ) +
            row("Second pick", p.extra) +
            row(
              p.chip === chips[4] ? "Target" : "Rival",
              [chips[3], chips[4]].includes(p.chip) ? p.rival : "",
            ) +
            row("Safe Passage", p.personalShield ? "Active" : "")) +
      (e.id !== "1" && !visible().some((a) => s.ps[a.id]?.[s.id])
        ? row("Traitors removed", String(p.removed))
        : "") +
      (e.id === "1"
        ? (() => {
            const resolved = resolveOriginalTraitors(p, seatOrder());
            const origLabel = resolved.names.length
              ? resolved.names.join(", ") +
                (resolved.fromDice ? " (🎲 dice)" : "")
              : p.dice?.length
                ? "🎲 Seats " +
                  p.dice.map((n) => "#" + n).join(", ") +
                  " (filled when cast is announced)"
                : "No names selected. Edit before the deadline to earn name points.";
            return (
              "<details open><summary>Series predictions</summary>" +
              row("Originals", origLabel) +
              row("Starting count", String(p.count)) +
              row("Removed", String(p.removed)) +
              twistList
                .filter((t) => p[t.key])
                .map((t) =>
                  row(
                    t.short,
                    esc(
                      t.key === "earlyRemoval"
                        ? earlyRemovalLabel(p[t.key])
                        : p[t.key]!,
                    ) +
                      (visible().length
                        ? " · " + (esc(twistOutcome(t.key)) || redacted())
                        : ""),
                    true,
                  ),
                )
                .join("") +
              "</details>"
            );
          })()
        : "") +
      `<div class="row">${btn("editPicks", "Edit predictions", "primary")}</div>`,
  );
}

function invalidNames(p: Partial<PickRow>) {
  const active = remaining();
  return [
    ...new Set(
      [p.ban, p.kill, p.offer, p.shield || "", p.extra, ...(p.last || [])].filter(
        (v): v is string => !!v && !active.includes(v),
      ),
    ),
  ];
}
function catchUpPanel() {
  const latest = visible().at(-1);
  if (!latest) return "";
  const waiting = visible().filter((e) => !s.rs[e.id]);
  const result = s.rs[latest.id],
    e = next(),
    saved = e && s.ps[e.id]?.[s.id];
  const stale = saved ? invalidNames(saved) : [];
  const draft = e && getDraft(e)?.fields;
  const missing = draft
    ? invalidNames({ ...draft, last: [draft.last0, draft.last1] })
    : [];
  const lines = linesFor(s.id, latest);
  const pts = lines.reduce((n, l) => n + l.value, 0);
  const exits = result
    ? [...result.ban, ...result.kill, ...result.departed]
    : [];
  const review = waiting[0];
  return (
    '<section class="panel catchup">' +
    (result
      ? '<div class="row"><strong>Episode ' +
        latest.id +
        " · " +
        (pts > 0 ? "+" : "") +
        pts +
        " pts</strong>" +
        btn("replay:" + latest.id, "See recap", "quiet") +
        "</div>" +
        (exits.length
          ? "<small>Out of the game · " + esc(exits.join(", ")) + "</small>"
          : "")
      : "") +
    (review
      ? `<div class="waitingCard"><h3>Episode ${esc(waiting.map((a) => a.id).join(", "))} results pending</h3><ul class="waitingList">` +
        (e
          ? `<li>You can still enter Episode ${esc(e.id)} picks now (avoid anyone you saw leave).</li>`
          : "") +
        `<li>Scores update automatically once published.</li></ul><div class="waitingActions">` +
        (s.isSeriesAdmin
          ? btn(
              "reviewEpisode:" + review.id,
              "Enter Ep " + review.id + " results",
              "primary",
            )
          : "") +
        btn("checkRound", "Check for updates", "quiet") +
        `</div></div>`
      : "") +
    (stale.length
      ? '<p role="alert">Your saved picks include ' +
        esc(stale.join(", ")) +
        ". They’ve left the castle. Update your picks before the deadline.</p>" +
        (!draft && editKey !== draftKey(e)
          ? btn("editPicks", "Fix my picks", "primary")
          : "")
      : "") +
    (missing.length
      ? '<p role="alert">Choose replacements for ' +
        esc(missing.join(", ")) +
        ". Your other draft picks are still here.</p>"
      : "") +
    "</section>"
  );
}
let lastVisitCache = { key: "", html: "", results: [] as string[] };
function sinceLastVisit(points: number, rank: number, openEp: string) {
  const vk = `tno_visit_${demo ? "demo" : "live"}_${s.leagueId || "legacy"}_${s.id}`;
  const scored = visible().filter(ep => s.rs[ep.id]).map(ep => ep.id);
  const sessionKey = JSON.stringify([vk, s.seen, openEp, scored]);
  if (lastVisitCache.key === sessionKey) return lastVisitCache;
  let prev: Visit | null = null;
  try {
    prev = JSON.parse(lsGet(vk, "null"));
  } catch {}
  const cur = { seen: s.seen, scored, total: points, rank, openEp };
  lsSet(vk, JSON.stringify(cur));
  if (!prev) {
    lastVisitCache = { key: sessionKey, html: "", results: [] };
    return lastVisitCache;
  }
  const results = newResults(prev, scored);
  const notes: string[] = [];
  if (results.length) {
    const ptsDiff = points - prev.total;
    if (ptsDiff !== 0)
      notes.push(
        `<strong>${ptsDiff > 0 ? "+" : ""}${Math.abs(ptsDiff)} pts</strong> ${ptsDiff > 0 ? "earned" : "lost"}`,
      );
    if (prev.seen > 0 && prev.rank && rank !== prev.rank) {
      const move = prev.rank - rank;
      notes.push(
        move > 0
          ? `Moved up <strong>${move}</strong> place${move === 1 ? "" : "s"} to #${rank}`
          : `Moved to <strong>#${rank}</strong>`,
      );
    }
    const newlyScored = visible().filter(a => results.includes(a.id));
    const returnedChips = newlyScored
      .flatMap((a) => {
        const p = s.ps[a.id]?.[s.id];
        const activeIds = Object.keys(s.ps[a.id] || {});
        const out: string[] = [];
        if (p?.chip && !a.final && refund(p, s.rs[a.id], a, activeIds))
          out.push(p.chip);
        if (p?.personalShield && !a.final && refundShield(p, s.rs[a.id], a))
          out.push("Safe Passage");
        return out;
      });
    if (returnedChips.length)
      notes.push(
        `Chip returned: <strong>${esc(returnedChips.join(", "))}</strong>`,
      );
    const shieldWorked = newlyScored.some((a) =>
      linesFor(s.id, a).some((l) => l.label === "Safe Passage did its job!"),
    );
    if (shieldWorked) notes.push("<strong>Safe Passage did its job!</strong>");
  }
  if (openEp && openEp !== prev.openEp) {
    notes.push(`Episode <strong>${esc(openEp)}</strong> predictions opened`);
  }
  const links = results.map(id => btn("replay:" + id, "Episode " + id + " recap", "quiet")).join("");
  const html = notes.length || links
    ? panel(
        '<div class="eyebrow">Since your last visit</div>' +
        (notes.length ? '<ul class="visitNotes"><li>' + notes.join("</li><li>") + "</li></ul>" : "") + links,
      )
    : "";
  lastVisitCache = { key: sessionKey, html, results };
  return lastVisitCache;
}
function homeStateHeading(
  e: Episode | undefined,
  old: any,
  d: any,
  castLen: number,
  justGotResults: boolean,
  awaitingResults: boolean,
) {
  if (justGotResults) return "New results are in";
  if (awaitingResults) return "Results pending";
  if (!e) {
    const seriesOver = visible().some((a) => a.final && !!s.rs[a.id]);
    if (seriesOver) return "Series finished";
    return s.eps.at(-1)?.final ? "Results pending" : "No date yet";
  }
  if (d) return "Continue your draft";
  if (old) {
    if (editKey === draftKey(e)) return "Edit your predictions";
    return lock(e) - now() > 86400000
      ? 'Picks sealed <span class="headingTick" aria-hidden="true">✓</span>'
      : 'Predictions sealed <span class="headingTick" aria-hidden="true">✓</span>';
  }
  return castLen || e.id === "1" ? "Make your predictions" : "The castle awaits";
}
function epWelcomeKey(epId: string) {
  return `tno_epwelcome_${demo ? "demo" : s.leagueId || "legacy"}_${s.id}_${epId}`;
}
function epWelcomeBanner(e: Episode) {
  if (e.id === "1" || lsGet(epWelcomeKey(e.id))) return "";
  let msg = "";
  if (e.final) {
    msg =
      "Welcome to the Final. Chips are replaced by your All In wager (up to 15 pts) and optional prize winner picks.";
  } else if (e.noBan && e.closed) {
    msg = `Welcome to Episode ${e.id}. Banishment and murder picks are closed tonight; only optional recruitment is open.`;
  } else if (e.noBan) {
    msg = `Welcome to Episode ${e.id}. Banishment is closed tonight. Predict who gets murdered.`;
  } else if (e.closed) {
    msg = `Welcome to Episode ${e.id}. Murder is closed tonight. Predict who gets banished.`;
  } else {
    msg = "";
  }
  const dismissedCount =
    (lsGet(guideKey()) ? 1 : 0) +
    s.eps.filter((ep) => ep.id !== e.id && lsGet(epWelcomeKey(ep.id))).length;
  const showPs = shouldShowHowToPlayReminder(e, s.eps, dismissedCount);
  const psHtml = showPs
    ? `<p class="epWelcomePs">P.S. tap <button type="button" class="goldLink" data-act="help">How to play</button> for a reminder on anything.</p>`
    : "";
  const bodyHtml = msg
    ? `<p>${esc(msg)}</p>`
    : `<div class="epWelcomeBody"><strong>Welcome to Episode ${esc(e.id)}</strong><p>Predict who gets banished and murdered before the lock.${e.id === "2" ? " Much quicker than Episode 1, you’ll be pleased to hear!" : ""}</p>${psHtml}</div>`;
  return `<div class="epWelcome" role="status">${bodyHtml}${btn("dismissEpWelcome:" + e.id, "Got it", "quiet", "Dismiss episode welcome")}</div>`;
}
function homeStandingsPeek(allScores: ReturnType<typeof scores>) {
  if (!visible().some((ep) => !!s.rs[ep.id])) return "";
  const sorted = s.players
    .filter((id) => allScores[id])
    .map((id) => ({ id, total: allScores[id].total }))
    .sort((a, b) => b.total - a.total || a.id.localeCompare(b.id));
  if (!sorted.length) return "";
  const ranks = rankByScore(
    sorted.map((r) => ({ id: r.id, score: r.total })),
  );
  const topScore = sorted[0].total;
  const mine = allScores[s.id]?.total ?? 0;
  const leaders = sorted.filter((r) => r.total === topScore);
  const gapLabel =
    mine === topScore
      ? leaders.length > 1
        ? "Joint first"
        : sorted.length > 1
          ? `Your lead · +${topScore - sorted[1].total} pts`
          : "Outright first"
      : `${topScore - mine} pts behind first`;
  const topFive = sorted.slice(0, 5);
  const meOutside = !topFive.some((r) => r.id === s.id);
  const meRow = meOutside ? sorted.find((r) => r.id === s.id) : undefined;
  const rowHtml = (r: { id: string; total: number }) =>
    `<li class="${r.id === s.id ? "me" : ""}"><span>${ranks.get(r.id)}. ${esc(cap(r.id))}${r.id === s.id ? " <small>(You)</small>" : ""}${catchUpRowBadge(r.id, allScores[r.id])}</span><strong>${r.total} pts</strong></li>`;
  return panel(
    `<div class="peekHead"><span class="eyebrow">League snapshot</span><strong>${esc(gapLabel)}</strong></div>` +
      `<ol class="board peekBoard">${topFive.map(rowHtml).join("")}${meRow ? `<li class="peekBreak" aria-hidden="true"><span>···</span></li>` + rowHtml(meRow) : ""}</ol>` +
      `<div class="peekAction">${btn("League", "Full standings & chart →", "peekBtn")}</div>`,
  );
}
function scenePick(key: "ban" | "kill", cast: string[], value: string) {
  const field = sel(key, key === "ban" ? "Banished" : "Murdered", cast, value, true);
  if (!cast.length || typeof HTMLDialogElement === "undefined" || !HTMLDialogElement.prototype.showModal) return field;
  const ban = key === "ban";
  const photo = value ? s.castPhotos?.[value] : "";
  const rightHtml = value && photo
    ? `<img class="portalAvatar" src="${esc(photo)}" alt="${esc(value)}" width="48" height="48" loading="lazy" decoding="async">`
    : `<span class="portalCta">${ban ? "Write slate ›" : "Seal letter ›"}</span>`;
  return `<div class="scenePick">${field}<button type="button" class="enterRoom" data-room="${key}" aria-haspopup="dialog">
    <span class="portalLeft"><span class="portalKicker">${ban ? "The Round Table" : "The Turret"}</span><span class="portalTitle">${ban ? "Banished" : "Murdered"}</span><span class="portalPick">${value ? esc(value) + " · Tap to change" : ban ? "No name written yet" : "No letter sealed yet"}</span></span>
    <span class="portalRight">${rightHtml}</span></button></div>`;
}
function picks(isCatchUp = false) {
  let e = next(),
    allScores = scores(),
    points = allScores[s.id].total,
    rank =
      1 + Object.values(allScores).filter((row) => row.total > points).length,
    hasResults = visible().some((ep) => !!s.rs[ep.id]);
  const cutoffMs = e && isCatchUp ? catchUpCutoff(e, s.eps) : null;
  const welcomeLine =
    "Welcome back, " +
    esc(cap(s.id)) +
    " · " +
    esc(s.leagueName);
  const { html: sincePanel, results } = isCatchUp
    ? { html: "", results: [] } : sinceLastVisit(points, rank, e?.id || "");
  const justGotResults = results.length > 0;
  const waiting = visible().filter(ep => !s.rs[ep.id]).map(ep => ep.id);
  const episodes = justGotResults ? results : waiting;
  const resultLabel = episodes.length
    ? (episodes.length === 1 ? "Episode " : "Episodes ") + esc(episodes.join(", "))
    : "";
  const peekPanel = homeStandingsPeek(allScores);
  const refreshText = formatRefreshEps(s.chipRefreshEps);
  const tagPanel = (label: string, keyName: string, html: string) =>
    html.replace(
      '<section class="panel">',
      `<section class="panel" data-step-label="${label}" data-review-section="${keyName}">`,
    );
  if (!e) {
    const seriesOver = visible().some((a) => a.final && !!s.rs[a.id]);
    return (
      hero(
        resultLabel || welcomeLine,
        homeStateHeading(undefined, null, null, 0, justGotResults, !!waiting.length),
      ) +
      freshnessBadge() +
      sincePanel +
      peekPanel +
      catchUpPanel() +
      panel(
        seriesOver
          ? "<h2>Final standings & awards</h2><p>The series is complete. See who outwitted the Round Table.</p>" +
              btn("League", "See final standings & awards", "primary")
          : (s.eps.at(-1)?.final
              ? "<h2>Final scores pending</h2>"
              : "<h2>Awaiting the next air date</h2><p>New deadlines appear here once confirmed.</p>" +
                (s.isSeriesAdmin
                  ? btn("reviewDates", "Review dates", "quiet")
                  : "")) + btn("League", "View standings", "primary"),
      )
    );
  }
  let old = s.ps[e.id]?.[s.id],
    d = getDraft(e),
    p = old || empty(),
    cast = remaining();
  let used = visible()
    .filter((a) => {
      let x = s.ps[a.id]?.[s.id];
      return (
        !a.final &&
        x?.chip &&
        !refund(x, s.rs[a.id], a, Object.keys(s.ps[a.id] || {}))
      );
    })
    .map((a) => key(a, s.ps[a.id][s.id].chip, s.chipRefreshEps));
  let shieldUsed = visible().some((a) => {
    let x = s.ps[a.id]?.[s.id];
    return !a.final && !!x?.personalShield && !refundShield(x, s.rs[a.id], a);
  });
  const origCountVal = Math.min(5, Math.max(1, p.count || 3));
  const resolvedOrig = resolveOriginalTraitors(p, seatOrder());
  const selectedOrig = resolvedOrig.names;
  const savedDice = (p.dice || []).slice(0, origCountVal);
  const introEyebrow =
    e.id === "1" ? "Series predictions" : `Welcome to Episode ${e.id}`;
  const introText =
    e.id === "1"
      ? `Predict the starting Traitors and series twists before ${fmtUkShortTime(lock(e))} UK. Later episodes are much quicker.`
      : `Make your Episode ${e.id} predictions before ${fmtUkShortTime(lock(e))} UK.`;
  const episodeLabel = isCatchUp
    ? "Episode " + esc(e.id) + " · Catch-up"
    : resultLabel || ("Episode " + esc(e.id) + (e.final ? " · Final" : ""));
  const picksHeader =
    `<section class="picksHeader">` +
    `<div class="picksMeta"><span>Welcome back, ${esc(cap(s.id))}</span><span class="picksLeague">${esc(s.leagueName)}</span></div>` +
    `<div class="picksKicker">${episodeLabel}</div>` +
    `<h1>${isCatchUp ? "Catch-up picks" : homeStateHeading(e, old, d, cast.length, justGotResults, !!waiting.length)}</h1>` +
    `</section>`;
  return (
    picksHeader +
    (isCatchUp
      ? panel(
          `<div class="eyebrow">Honour system</div><p>Only submit before watching Episode ${esc(e.id)}. Chips and Safe Passage are disabled. Your league host can approve this episode to count toward normal standings.</p>${btn("cancelCatchUp", "Back to seal", "quiet")}`,
        )
      : freshnessBadge() +
        sincePanel +
        peekPanel +
        (!old && !s.submitted[s.id] && !lsGet(guideKey())
          ? `<div class="introStrip" role="status"><div class="introBody"><strong>${esc(introEyebrow)}</strong><p>${esc(introText)}</p><p class="epWelcomePs">Tap <button type="button" class="goldLink" data-act="help">How to play</button> for a reminder on anything.</p></div>${btn("dismissIntro", "Got it", "quiet introDismiss", "Dismiss introduction")}</div>`
          : epWelcomeBanner(e)) +
        commissionerNote(e)) +
    (isCatchUp && cutoffMs !== null
      ? `<section class="deadline"><div class="row"><strong>Catch-up closes ${esc(fmtShareLock(cutoffMs))} UK</strong>${hasResults ? `<span>${points} pts</span>` : ""}</div></section>`
      : `<section class="deadline"><div class="row"><strong>${e.final ? "Final" : "Episode " + esc(e.id)} picks lock ${time(e)}</strong>${hasResults ? `<span>${points} pts</span>` : ""}</div><div id="countdown" role="timer" aria-live="off"></div><details class="scheduleDrop"><summary><span class="schedTitle">Episode schedule</span><em class="schedHint">Confirmed so far</em></summary><div class="scheduleList">${s.eps.map((a) => '<div class="row"><span>Episode ' + a.id + "</span><span>" + time(a) + (lock(a) <= now() ? " · Locked" : "") + "</span></div>").join("")}</div></details></section>`) +
    (isCatchUp ? "" : catchUpPanel()) +
    (!isCatchUp && old && !d && editKey !== draftKey(e)
      ? summary(e, old)
      : !cast.length && e.id !== "1"
        ? panel(
            "<h2>Your seat is reserved</h2><p>The cast is still under wraps. Return when the names are announced to make your predictions.</p>",
          )
        : `
 <form id="picks">
 <div class="draftNote" ${!isCatchUp && (d || old) ? "" : "hidden"}><small>${old ? "Your submitted picks count until you update them." : "Only submitted picks count."}</small> ${btn("discardDraft", old ? "Return to saved picks" : "Discard draft", "quiet")}</div>
 ${
   e.id === "1"
     ? tagPanel(
         "Traitors",
         "orig",
         panel(
           '<div class="eyebrow">Series predictions · once only</div><h2>Who can’t you trust?</h2>' +
             '<p class="origLead">How many starting Traitors will Claudia choose at the Round Table?</p><p class="origPts"><strong>5 pts</strong> right count · <strong>5 pts</strong> per name · <strong>+10</strong> all</p><p class="origNote"><small>Admin discretion applies if Episode 1 changes the mechanic (e.g. a Night 1 recruitment).</small></p>' +
             `<p class="reassure">Nobody knows yet. Go with your gut. You can change everything until <strong>${esc(fmtLockTime(lock(e)))}</strong>.</p>` +
             `<div class="countRow" role="group" aria-label="Number of starting Traitors">${[1, 2, 3, 4, 5]
               .map(
                 (n) =>
                   `<button type="button" class="pill${origCountVal === n ? " active" : ""}" data-orig-count="${n}" aria-pressed="${origCountVal === n}">${n} Traitor${n === 1 ? "" : "s"}</button>`,
               )
               .join("")}</div>` +
             `<input type="hidden" name="count" value="${origCountVal}">` +
             `<input type="hidden" name="dice" value="${esc(savedDice.join(","))}">` +
             (cast.length
               ? (resolvedOrig.fromDice
                   ? '<p class="draftNote"><small>🎲 Filled from your dice roll. Change any name below before the lock if you want.</small></p>'
                   : "") +
                 `<div class="origHead"><strong id="origCounter">${selectedOrig.length} of ${origCountVal} selected</strong><button type="button" class="quiet" data-roll-cast="1">🎲 Roll for me</button></div>` +
                 `<div class="origGrid" role="group" aria-label="Choose starting Traitors">${cast
                   .map((name) => {
                     const photo = s.castPhotos?.[name] || OFFICIAL_CAST_PHOTOS[name];
                     return `<button type="button" class="castTile${selectedOrig.includes(name) ? " active" : ""}${photo ? " hasPhoto" : ""}" data-orig-pick="${esc(name)}" aria-pressed="${selectedOrig.includes(name)}">${photo ? `<img class="castPhoto" src="${esc(photo)}" alt="" width="64" height="64" loading="lazy" decoding="async">` : ""}<span>${esc(name)}</span></button>`;
                   })
                   .join("")}</div>` +
                 [0, 1, 2, 3, 4]
                   .map(
                     (i) =>
                       `<input type="hidden" name="o${i}" value="${esc(selectedOrig[i] || "")}">`,
                   )
                   .join("")
               : `<div class="diceBox"><p><strong>Cast not announced yet.</strong> Roll the dice to claim <span id="diceCount">${origCountVal}</span> numbered seats now. When the cast is announced, each seat is filled fairly and automatically, and you can still swap names until the lock.</p><div class="row"><button type="button" class="primary" data-roll-dice="1">${savedDice.length ? "🎲 Re-roll seats" : "🎲 Roll dice for seats"}</button></div><div id="origDiceDisplay" class="diceSeats">${savedDice.length ? savedDice.map((n) => `<span class="diceSeat">Seat #${n}</span>`).join("") : "<small>No seat numbers rolled yet (optional; you can also wait for the cast, usually announced on New Year’s Day).</small>"}</div></div>`) +
             '<div class="removedCard"><div class="eyebrow">Series bonus · +5 exact, +2 one away</div><h3>Total Traitors removed by the end</h3><p><small>Count everyone who leaves as a Traitor across the whole series, including recruits.</small></p><div class="grid">' +
             input(
               "removed",
               "How many Traitors will be removed?",
               p.removed,
               'type="number" min="0" max="50" required',
             ) +
             "</div></div>",
         ),
       )
     : ""
 }
 ${
   e.id === "1"
     ? tagPanel(
         "Twists",
         "twists",
         panel(
           '<div class="eyebrow">Series predictions · +3 pts each</div><h2>What twists will happen this series?</h2><p>Predict what happens over the course of the series for bonus points.</p><p class="reassure twistHint"><strong class="twistLockGold">Locks before Episode 1.</strong> Answers stay hidden until you’ve watched the episode they happen in.</p><div class="twistGrid">' +
             twistList
               .map(
                 (t, idx) =>
                   '<div class="twistItem">' +
                   ("threeWay" in t
                     ? `<label><span class="twistQ"><span class="twistNum">${idx + 1}.</span> ${esc(t.label)}</span><select name="${t.key}" required><option value="">Choose…</option>${earlyRemovalOptions.map((o) => `<option value="${o.value}" ${p.earlyRemoval === o.value ? "selected" : ""}>${o.label}</option>`).join("")}</select></label>`
                     : `<label for="${fieldId(t.key)}"><span class="twistQ"><span class="twistNum">${idx + 1}.</span> ${esc(t.label)}</span><select id="${fieldId(t.key)}" name="${t.key}" required><option value="">Choose…</option><option${p[t.key] === "Yes" ? " selected" : ""}>Yes</option><option${p[t.key] === "No" ? " selected" : ""}>No</option></select></label>`) +
                   "</div>",
               )
               .join("") +
             "</div>",
         ),
       )
     : ""
 }
 ${
   +e.id === 2 && !e.final && !s.ps["1"]?.[s.id] && !visible().some((a) => s.ps[a.id]?.[s.id])
     ? tagPanel(
         "Series",
         "late",
         panel(
           "<h2>Late arrival</h2>" +
             input(
               "removed",
               "Total Traitors removed by the end · 2 pts, 1 if one out",
               p.removed,
               'type="number" min="0" max="50" required',
             ),
         ),
       )
     : ""
 }
 ${tagPanel(
   "Tonight",
   "tonight",
   panel(
     '<div class="eyebrow">Episode ' +
       e.id +
       (e.noBan && e.closed && !e.final ? " · Optional" : "") +
       "</div><h2>" +
       (e.noBan && e.closed
         ? e.final
           ? "Final round"
           : "Night 1 recruitment?"
         : "Who leaves tonight?") +
       "</h2><p>" +
       (e.noBan && e.closed
         ? e.final
           ? "No banishment or murder picks for the Final. Make your wagers below."
           : !cast.length
             ? "No banishment or murder in Episode 1. Once the cast arrives, you can optionally guess a Night 1 recruitment."
             : "No banishment or murder tonight. Optionally pick who gets offered recruitment (<strong>+20</strong> right, <strong>−5</strong> wrong, 0 if none), or leave unselected to skip."
         : "10 points each. A rare correct pick earns 5 extra.") +
       "</p>" +
       (e.noBan && e.closed
         ? ""
         : "<details><summary>What counts as rare?</summary><p>Fewer than a quarter of players who submitted picks chose that name for the same outcome, or you were the only one in a round with at least three players.</p></details>") +
       (e.noBan && e.closed && !e.final && cast.length
         ? `<input type="hidden" name="offer" value="${esc(p.offer || "")}"><div class="origHead"><strong id="offerCounter">${p.offer ? "Picked · " + esc(p.offer) : "None selected (skip)"}</strong>${p.offer ? '<button type="button" class="quiet" data-offer-clear="1">Clear</button>' : ""}</div><div class="origGrid" role="group" aria-label="Optional recruitment offer">${cast
             .map((name) => {
               const photo = s.castPhotos?.[name];
               const active = p.offer === name;
               return `<button type="button" class="castTile${active ? " active" : ""}${photo ? " hasPhoto" : ""}" data-offer-pick="${esc(name)}" aria-pressed="${active}">${photo ? `<img class="castPhoto" src="${esc(photo)}" alt="" width="64" height="64" loading="lazy" decoding="async">` : ""}<span>${esc(name)}</span></button>`;
             })
             .join("")}</div>`
         : '<div class="grid">' +
           (() => {
             const knownTraitors = new Set(s.rs["1"]?.original || []);
             const banCast = e.banPool?.length
               ? cast.filter((c) => e.banPool!.includes(c))
               : cast;
             const baseKillCast = cast.filter((c) => !knownTraitors.has(c));
             const killCast = e.killPool?.length
               ? baseKillCast.filter((c) => e.killPool!.includes(c))
               : baseKillCast;
             const banVal = banCast.includes(p.ban) ? p.ban : "";
             const killVal = killCast.includes(p.kill) ? p.kill : "";
             return (
               (e.noBan
                 ? e.closed
                   ? ""
                   : "<p>Banishment pick closed</p>"
                 : (e.banPool?.length
                     ? `<p class="shortlistNote"><small>Banishment shortlist · ${banCast.length} eligible</small></p>`
                     : "") + scenePick("ban", banCast, banVal)) +
               (e.closed
                 ? e.noBan
                   ? ""
                   : "<p>Murder pick closed</p>"
                 : (e.killPool?.length
                     ? `<p class="shortlistNote"><small>Murder shortlist · ${killCast.length} eligible</small></p>`
                     : "") + scenePick("kill", killCast, killVal))
             );
           })() +
           (() => {
             const optBlock = (
               fieldName: "shield" | "offer",
               title: string,
               hint: string,
               val: string,
             ) => {
               const open = !!val;
               return (
                 `<div class="photoField optPickBlock${open ? " isOpen" : ""}" data-opt-field="${fieldName}">` +
                 `<input type="hidden" name="${fieldName}" value="${esc(val)}">` +
                 `<div class="optPickHead">` +
                 `<button type="button" class="optPickToggle" data-opt-toggle="${fieldName}" aria-expanded="${open}">` +
                 `<span class="optArrow" aria-hidden="true">▸</span>` +
                 `<span class="optPickMeta"><strong>${esc(title)}</strong><small data-single-count="${fieldName}">${esc(val || hint)}</small></span>` +
                 `</button>` +
                 `<div class="optYesNo" role="group" aria-label="${esc(title)}?">` +
                 `<button type="button" class="${!open ? "active" : ""}" data-opt-yesno="no" data-opt-for="${fieldName}" aria-pressed="${!open}">No</button>` +
                 `<button type="button" class="${open ? "active" : ""}" data-opt-yesno="yes" data-opt-for="${fieldName}" aria-pressed="${open}">Yes</button>` +
                 `</div></div>` +
                 `<div class="optPickBody"${open ? "" : " inert"}><div class="optPickInner">` +
                 `<div class="origGrid" role="group" aria-label="${esc(title)}">${cast
                   .map((name) => {
                     const photo = s.castPhotos?.[name];
                     const active = val === name;
                     return `<button type="button" class="castTile${active ? " active" : ""}${photo ? " hasPhoto" : ""}" data-single-pick="${fieldName}" data-single-name="${esc(name)}" aria-pressed="${active}">${photo ? `<img class="castPhoto" src="${esc(photo)}" alt="" width="64" height="64" loading="lazy" decoding="async">` : ""}<span>${esc(name)}</span></button>`;
                   })
                   .join("")}</div>` +
                 `</div></div></div>`
               );
             };
             const shieldHtml =
               e.noBan && e.closed && !e.final && cast.length
                 ? ""
                 : e.id === "1" || e.final || !cast.length
                   ? ""
                   : optBlock(
                       "shield",
                       "Shield winner",
                       "Optional · +5 right, 0 on miss",
                       p.shield || "",
                     );
             const offerHtml =
               e.final || !cast.length
                 ? ""
                 : optBlock(
                     "offer",
                     "Recruitment or ultimatum offer",
                     "Optional · +20 right, −5 wrong",
                     p.offer || "",
                   );
             return shieldHtml + offerHtml;
           })() +
       "</div>"),
   ),
 )}
 ${
   e.final
     ? tagPanel(
         "Wagers",
         "final",
         panel(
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
               "Stake · up to " + Math.max(0, Math.min(points, 15)) + " points",
               p.stake,
               'type="number" required min="0" max="' +
                 Math.max(0, Math.min(points, 15)) +
                 '"',
             ) +
             '<p id="stakePreview" aria-live="polite"></p>' +
             "<p>Last Ones Standing · +10 per winner, −5 per miss</p>" +
             [0, 1]
               .map((i) =>
                 sel("last" + i, "Prize winner " + (i + 1), cast, p.last[i]),
               )
               .join("") +
             '<p class="hint">No chips or Safe Passage in the Final.</p>',
         ),
       )
     : e.noBan && e.closed
       ? ""
       : isCatchUp
         ? panel(
             '<h2>Chips unavailable</h2><p>Chips and Safe Passage cannot be played on catch-up picks.</p>',
           )
         : tagPanel(
           "Chip",
           "chip",
           panel(
             `<h2>Play a chip</h2><p>Tap a chip to play it, or tap again to save it for later. ${
               refreshText
                 ? `Standard chips reset at ${esc(refreshText)}.`
                 : "Standard chips do not reset this series."
             }</p>` +
               (() => {
                 const chipMeta: Record<string, { sub: string; svg: string; rare?: boolean }> = {
                   Dagger: { sub: "2× points", svg: '<path d="M14.5 3.5l6 6-11 11-5.5 1.5 1.5-5.5 9-13zM12 6l6 6"/>' },
                   "Split Vote": { sub: "2nd guess", svg: '<path d="M12 20V10M12 10L6 4M12 10l6-6M6 8V4h4M18 8V4h-4"/>' },
                   "Clean Sweep": { sub: "+20 if both right", svg: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 5-5.5"/>' },
                   Betrayal: { sub: "Beat a rival", svg: '<path d="M3 10c2.5-3 6-4 9-1 3-3 6.5-2 9 1-1.5 5-5 7-9 5-4 2-7.5 0-9-5z"/>' },
                   "Poisoned Chalice": { sub: "1 use all series", svg: '<path d="M7 4h10v4a5 5 0 0 1-10 0V4zM12 13v6M8 20h8"/>', rare: true },
                 };
                 const usedEp = (c: string) => {
                   const k = key(e, c, s.chipRefreshEps);
                   const ep = s.eps.find((ep) => {
                     const pr = s.ps[ep.id]?.[s.id];
                     return pr?.chip === c && key(ep, c, s.chipRefreshEps) === k && ep.id !== e.id;
                   });
                   return ep ? `Used in Ep ${ep.id}` : used.includes(k) ? "Used" : "";
                 };
                 const shieldUsedEp = s.eps.find((ep) => s.ps[ep.id]?.[s.id]?.personalShield && ep.id !== e.id);
                 const cards = chips.map((c) => {
                   const u = usedEp(c);
                   const unavailable =
                     !!u ||
                     (e.closed && c === chips[2]) ||
                     (e.noBan && (c === chips[2] || c === chips[3])) ||
                     ((c === chips[3] || c === chips[4]) && s.players.length < 2);
                   const m = chipMeta[c] || { sub: "", svg: "" };
                   const active = p.chip === c;
                   return `<button type="button" class="chipGridCard${active ? " active" : ""}${m.rare ? " rare" : ""}${unavailable ? " used" : ""}" data-chip-pick="${esc(c)}" ${unavailable ? "disabled" : ""} aria-pressed="${active}"><svg class="chipSvg" viewBox="0 0 24 24" aria-hidden="true">${m.svg}</svg><span class="chipGridName">${esc(c)}</span><span class="chipGridSub">${esc(u || m.sub)}</span></button>`;
                 });
                 const spUsed = shieldUsed ? (shieldUsedEp ? `Used in Ep ${shieldUsedEp.id}` : "Used") : "";
                 cards.push(
                   `<button type="button" class="chipGridCard${p.personalShield ? " active" : ""}${shieldUsed ? " used" : ""}" data-shield-toggle="1" ${shieldUsed ? "disabled" : ""} aria-pressed="${!!p.personalShield}"><svg class="chipSvg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/></svg><span class="chipGridName">Safe Passage</span><span class="chipGridSub">${esc(spUsed || "1 use all series")}</span></button>`,
                 );
                 return (
                   `<input type="hidden" name="chip" value="${esc(p.chip || "")}">` +
                   `<input type="hidden" name="personalShield" value="${p.personalShield ? "1" : ""}">` +
                   `<div class="chipGrid2x3" role="group" aria-label="Play a chip">${cards.join("")}</div>`
                 );
               })() +
               '<div id="extras"></div>',
           ),
         )
 }
 ${tagPanel("Review", "review", panel('<div class="eyebrow">Final review</div><h2>Check your predictions</h2><div id="reviewBody"><p>Review your choices before sealing them.</p></div>'))}
 <div class="savebar"><small id="picked"></small>${submit(old ? (isCatchUp ? "Update catch-up picks" : "Update picks") : isCatchUp ? "Save catch-up picks" : "Save picks")}</div><p class="saveNote">${isCatchUp ? "You can edit catch-up picks until 1 hour before the next episode, before breaking the seal." : `You can edit until the lock.${e.noBan && e.closed ? "" : " A void pick returns its chip."}`}</p></form>`)
  );
}
// Keep all panels mounted so going back preserves every field.
function setupSteps(resume = 0) {
  const form = app.querySelector<HTMLFormElement>("#picks");
  if (!form || next()?.id !== "1" || next().final) return;
  const panels = [...form.querySelectorAll<HTMLElement>(":scope > .panel")];
  const lastStep = panels.length - 1;
  const bar = form.querySelector<HTMLElement>(".savebar")!;
  const save = bar.querySelector("button")!;
  const saveText = save.textContent!;
  const steps = document.createElement("div");
  steps.className = "steps";
  steps.style.gridTemplateColumns =
    "repeat(" + panels.length + ", minmax(0, 1fr))";
  steps.setAttribute("role", "group");
  steps.setAttribute("aria-label", "Episode one picks");
  const labels = panels.map((p, idx) => p.dataset.stepLabel || "Step " + (idx + 1));
  const back = document.createElement("button");
  back.type = "button";
  back.textContent = "Back";
  bar.insertBefore(back, save);
  form.classList.add("stepped");
  form.prepend(steps);
  form.noValidate = true;
  let step = 0;
  const buttons = labels.map((name, i) => {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.onclick = () => show(i);
    steps.append(button);
    return button;
  });
  function show(i: number, focus = true) {
    step = Math.min(lastStep, Math.max(0, i));
    form!.dataset.step = String(step);
    if (focus && editing) remember(form!);
    panels.forEach((panel, j) => {
      panel.hidden = j !== step;
      if (j === step) buttons[j].setAttribute("aria-current", "step");
      else buttons[j].removeAttribute("aria-current");
    });
    back.hidden = !step;
    save.textContent =
      saveText === "Update picks" || step === lastStep
        ? saveText
        : "Next · " + labels[step + 1];
    updateReviewPanel(form!);
    countPicks();
    if (focus) {
      buttons[step].focus({ preventScroll: true });
      form!.scrollIntoView({
        block: "start",
        behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
      });
    }
  }
  back.onclick = () => show(step - 1);
  form.addEventListener("submit", (event) => {
    if (saveText === "Update picks" || step === lastStep) {
      const data = new FormData(form);
      if (form.querySelector(".origGrid")) {
        const count = Math.min(5, Math.max(1, Number(data.get("count")) || 3));
        const originals = ["o0", "o1", "o2", "o3", "o4"]
          .map((k) => data.get(k))
          .filter(Boolean);
        if (new Set(originals).size !== originals.length) {
          event.preventDefault();
          event.stopPropagation();
          show(0);
          return toast("Choose different starting Traitors.");
        }
        if (originals.length < 1) {
          event.preventDefault();
          event.stopPropagation();
          show(0);
          return toast("Select at least 1 starting Traitor to save.");
        }
        if (originals.length > count) {
          event.preventDefault();
          event.stopPropagation();
          show(0);
          return toast(
            `Select up to ${count} starting Traitor${count === 1 ? "" : "s"} (${originals.length} selected).`,
          );
        }
      }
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
    if (step < lastStep) show(step + 1);
  });
  show(resume >= 0 && resume <= lastStep ? resume : 0, false);
}
let extrasClearTimer: number | undefined;
function extras(animate = false) {
  const box = document.getElementById("extras");
  if (!box) return;
  let e = next(),
    p = s.ps[e.id]?.[s.id] || empty(),
    c = (app.querySelector("[name=chip]") as HTMLSelectElement).value,
    k = chips.indexOf(c);
  const examples = [
    "Double one pick’s points. Earn 20, or 30 with Lone Wolf. A miss costs 5.",
    "Pick two different names for one outcome. Either right earns 7 instead of 10, plus 5 for Lone Wolf.",
    "Get both banishment and murder right for a +20 bonus (40 pts, plus any rare bonuses). Getting just one right scores normally.",
    "Choose a rival. If you get the banishment right and they get it wrong, you gain 5. Each successful attacker earns 5, but your rival loses at most 10 to Betrayals per episode. Safe Passage blocks the attack. If they skip, you get the chip back.",
    "Play once per series (not in the Final). Pick one rival and get either departure right to halve their positive episode score (capped at 15 lost, rounded in their favour). Multiple Chalices don’t stack, and two players can poison each other.",
  ];
  const nextHtml =
    (k >= 0
      ? '<p class="example"><strong>' +
        esc(c) +
        ":</strong> " +
        examples[k] +
        " " +
        (k === 4
          ? "Returned if both outcomes are void or if your target does not play."
          : k === 2
            ? "Returned if either outcome is void."
            : k === 3
              ? "Returned if there is no banishment."
              : "Returned if your chosen outcome is void.") +
        "</p>"
      : "") +
    ([0, 1].includes(k)
      ? e.closed
        ? `<label for="${fieldId("target")}">Apply to<select id="${fieldId("target")}" name="target"><option value="ban" selected>Banishment</option></select></label>`
        : e.noBan
          ? `<label for="${fieldId("target")}">Apply to<select id="${fieldId("target")}" name="target"><option value="kill" selected>Murder</option></select></label>`
          : (() => {
              const cur =
                p.chip === c && (p.target === "ban" || p.target === "kill")
                  ? p.target
                  : "";
              const id = fieldId("target");
              return `<label for="${id}">Apply to<select id="${id}" name="target"><option value=""${cur === "" ? " selected" : ""}>Choose…</option><option value="ban"${cur === "ban" ? " selected" : ""}>Banishment</option><option value="kill"${cur === "kill" ? " selected" : ""}>Murder</option></select></label>`;
            })()
      : "") +
    (k === 1
      ? sel("extra", "Second name", remaining(), p.extra, true)
      : k === 3 || k === 4
        ? sel(
            "rival",
            k === 4 ? "Target player" : "Your rival",
            s.players.filter((i) => i !== s.id),
            p.rival,
            true,
          )
        : "");
  const reduced =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  clearTimeout(extrasClearTimer);
  const hasNew = nextHtml.trim().length > 0;
  const wasOpen = box.classList.contains("isOpen");
  const setInner = (html: string) => {
    box.innerHTML = html ? `<div class="extrasInner">${html}</div>` : "";
  };

  if (!animate || reduced) {
    box.classList.remove("extrasSwap");
    setInner(nextHtml);
    box.classList.toggle("isOpen", hasNew);
    return;
  }

  if (!hasNew) {
    box.classList.remove("extrasSwap", "isOpen");
    extrasClearTimer = window.setTimeout(() => {
      if (!box.classList.contains("isOpen")) box.replaceChildren();
    }, 240);
    return;
  }

  if (!wasOpen) {
    box.classList.remove("extrasSwap");
    setInner(nextHtml);
    requestAnimationFrame(() => {
      box.classList.add("isOpen");
    });
    return;
  }

  // Already open: stay open and do a subtle, calm opacity settle.
  setInner(nextHtml);
  box.classList.remove("extrasSwap");
  void box.offsetWidth;
  box.classList.add("extrasSwap");
}
function seal() {
  const curEp = next();
  let r = s.rs[curEp.id];
  const exits = r ? [...r.ban, ...r.kill, ...r.departed] : [];
  const published = !!r || s.readyEpisode === curEp.id;
  const sinceLock = now() - lock(curEp);
  const phase = sealPhase(published, sinceLock, demo);
  const airing = phase === "airing";
  const sealTitle = published ? "The results are in" : airing ? "Now airing" : "Awaiting results";
  const sealSub = published
    ? "Your score awaits behind the seal."
    : airing
      ? "Your predictions are sealed.<br>Enjoy the episode.<br>Daily games are spoiler-free."
      : "Already watched? You can open the seal now. Your score will follow when the results arrive.";
  const hint =
    demo && exits.length
      ? '<p class="rehearsalHint">Rehearsal hint: ' +
        esc(exits[0]) +
        " left in this episode.</p>"
      : "";
  const chipsInPlay =
    !curEp.final && !(curEp.noBan && curEp.closed)
      ? s.players.filter(
          (pid) =>
            s.chipSubmitted?.[pid] === curEp.id ||
            (demo && !!s.ps[curEp.id]?.[pid]?.chip),
        ).length
      : 0;
  const chipTease =
    chipsInPlay > 0
      ? `<p class="chipTease">${chipsInPlay === 1 ? "One of you played a chip." : `${["", "", "Two", "Three", "Four", "Five"][chipsInPlay] || chipsInPlay} of you played a chip.`}</p>`
      : "";
  const myPick = s.ps[curEp.id]?.[s.id];
  const eligibleCatchUp = canSubmitCatchUp(curEp);
  const cutoffMs = eligibleCatchUp ? catchUpCutoff(curEp, s.eps) : null;
  const catchUpOffer =
    eligibleCatchUp && cutoffMs !== null
      ? `<div class="catchUpOffer">${
          myPick?.catchUp
            ? `<p><small>Catch-up picks sealed ✓ Break the seal after watching. You can edit until ${esc(fmtShareLock(cutoffMs))} UK.</small></p>${btn("openCatchUp", "Edit catch-up picks", "quiet")}`
            : `<p><small>Haven’t watched Episode ${esc(curEp.id)} yet? Honour system · closes ${esc(fmtShareLock(cutoffMs))} UK (no chips or Safe Passage).</small></p>${btn("openCatchUp", "Submit catch-up picks")}`
        }</div>`
      : myPick?.catchUp
        ? `<div class="catchUpOffer"><p><small>Catch-up picks sealed ✓ Break the seal after watching.</small></p></div>`
        : "";
  const letter = `<div class="castleLetter" aria-hidden="true">
    <span class="lakeMist"></span><span class="lanternGlow"></span>
    <span class="paperInside"></span><span class="paperFlap"></span>
    <span class="waxHalf"></span><span class="waxHalf rightHalf"></span>
    <span class="sealRing"></span>
  </div>`;
  return (
    `<div class="sealed" data-phase="${phase}">
      <section class="panel resultLetter">${letter}
      <div class="letterCopy">
        <div class="eyebrow">Episode ${esc(curEp.id)} · ${esc(s.leagueName)}</div>
        <h1>${sealTitle}</h1>
        <p>${sealSub}</p>${chipTease}${hint}
        ${airing ? "" : '<button type="button" class="primary" id="hold" aria-describedby="holdHelp">Hold to break the seal</button><small id="holdHelp">Once you’ve watched, hold for one second.</small>'}
        ${catchUpOffer}
      </div></section>` +
    (canRevealAll() ? btn("catchup", "I’m fully caught up") : "") +
    "</div>"
  );
}
const reported = new Set<string>();
function trialEvent(game:string,event:string,fields:Record<string,number|boolean>={}) {
 const date=day(now());
 if(!cloud||demo||!s.id||date<"2027-01-01"||closedGames()&&event!=="finish")return;
 const key=JSON.stringify([s.leagueId,s.id,date,game,event]);
 if(reported.has(key))return;
 reported.add(key);
 void cloud.logTrial({date,id:s.id,game,event,...fields},s.leagueId).catch(()=>reported.delete(key));
}
let reportOwner="",reportHtml="",reportRange="today";
const reportFor=()=>JSON.stringify([s.leagueId,s.id,day(now())]);
function dashboard(){
 if(!s.isSeriesAdmin&&!demo)return "";
 return panel('<details class="honours" id="trialInsights"><summary>Castle Trials insights</summary><p>Private statistics for this league. Choose a period to load results.</p><select id="reportRange" aria-label="Reporting period">'+
 Object.entries({today:"Today",yesterday:"Yesterday",seven:"Last seven days",series:"This series",date:"Specific date"}).map(([k,v])=>'<option value="'+k+'" '+(reportRange===k?'selected':'')+'>'+v+'</option>').join('')+
 '</select><input aria-label="Specific date" id="trialDate" type="date" min="2027-01-01" max="'+day(now())+'" value="'+day(now())+'">'+btn('trialReport','Load insights')+'<div id="reportBody" aria-live="polite">'+(reportOwner===reportFor()?reportHtml:'')+'</div></details>')
}
async function loadReport(){
 if(!s.isSeriesAdmin&&!demo)return;
 const owner=reportFor(),today=day(now()),leagueId=s.leagueId;
 reportRange=document.querySelector<HTMLSelectElement>("#reportRange")!.value;
 const specific=document.querySelector<HTMLInputElement>("#trialDate")!.value;
 const last=reportRange==="date"?specific:reportRange==="yesterday"?shift(today,-1):today;
 const start=reportRange==="series"?"2027-01-01":reportRange==="seven"&&shift(today,-6)>"2027-01-01"?shift(today,-6):reportRange==="seven"?"2027-01-01":last;
 const show=(html:string)=>{
  if(reportFor()!==owner)return;
  reportOwner=owner; reportHtml=html;
  const el=document.getElementById("reportBody"); if(el)el.innerHTML=html;
 };
 if(!last||last>today||last<"2027-01-01")return show("<p>Choose a scoring day from 1 January 2027 onwards.</p>");
 if(demo||!cloud)return show("<p>Rehearsal activity is excluded from live statistics.</p>");
 show("<p>Loading league statistics…</p>");
 const dates:string[]=[];
 for(let d=start<"2027-01-01"?"2027-01-01":start;d<=last;d=shift(d,1))dates.push(d);
 try{
 const {groupNames}=await loadRooms();
 const all=await Promise.all(dates.map(d=>cloud!.readTrials(d,leagueId)));
 show("<h3>"+start+(start===last?"":" to "+last)+"</h3>"+insights(all.flatMap(x=>x.events),all.flatMap(x=>x.scores),today,groupNames));
 }catch{show("<p>Couldn’t load the full period. Please retry.</p>")}
}
const gamePeriods = {daily:"Today", weekly:"This week", games:"This series"};
let gamePeriod: keyof typeof gamePeriods = "daily";
const trophyKey = () => JSON.stringify(["trialTrophies", demo, s.leagueId, s.id]);
app.addEventListener("toggle", event => {
  const cabinet = event.target;
  if (cabinet instanceof HTMLDetailsElement && cabinet.open && cabinet.matches(".cabinet")) {
    lsSet(trophyKey(), cabinet.dataset.earned || "0");
    cabinet.querySelector("summary strong")?.remove();
  }
}, true);
function gameRankings() {
  const d = day(now());
  const scoring = d >= "2027-01-01";
  const field = scoring ? gamePeriod : "daily";
  const end=closedGames()?(s.eps.find(e=>e.final)?.date||d):"9999-12-31";
  const rows=s.games.filter(g=>s.players.includes(g.id)&&g.date<=d&&g.date<=end&&g.date>=(scoring?"2027-01-01":d));
  const start = field === "daily" ? d : field === "weekly" ? week(d) : "2027-01-01";
  const hasResults = s.games.some(g => g.date >= start && g.date <= d &&
    (field === "daily" || g.date >= "2027-01-01") && s.players.includes(g.id));
  const tabs = scoring ? `<div class="gamePeriods" role="group" aria-label="League standings">${Object.entries(gamePeriods).map(([key,label]) =>
    `<button type="button" data-act="period:${key}" aria-pressed="${key===field}">${label}</button>`).join("")}</div>` : "";
  const trialLabels: Record<string, string> = {
    word: "Traitor Tile",
    cipher: "Cipher",
    chest: "Chest",
    council: "Council",
  };
  const periodRows = rows.filter((g) => g.date >= start && g.date <= d);
  const bestByTrial = Object.entries(trialLabels)
    .map(([tk, label]) => {
      const byPlayer = new Map<string, number>();
      for (const g of periodRows) {
        if (g.game === tk) byPlayer.set(g.id, (byPlayer.get(g.id) || 0) + (g.score || 0));
      }
      if (!byPlayer.size) return null;
      const top = Math.max(...byPlayer.values());
      if (top <= 0) return null;
      const winners = [...byPlayer.entries()]
        .filter(([, v]) => v === top)
        .map(([id]) => cap(id))
        .join(", ");
      return `<div class="revCell"><span class="revLbl">${esc(label)}</span><strong class="revVal resValSm">${esc(winners)} <small style="color:#9fb0ab;font-family:var(--sans);font-size:0.74rem">(${top})</small></strong></div>`;
    })
    .filter(Boolean)
    .join("");
  const bestPanel = bestByTrial
    ? `<section class="panel"><div class="eyebrow">League leaders · ${esc(gamePeriods[field])}</div><h2>Best at each trial</h2><div class="reviewSummaryGrid resGrid">${bestByTrial}</div></section>`
    : "";
  return `<section id="gameRanks">${tabs}<section class="panel"><h2>${gamePeriods[field]}</h2>${hasResults?standings(rows,field,d,badge):"<p>No scores yet for this period.</p>"}</section>${bestPanel}${scoring?trophies(rows,d,end,badge,s.id, Number(lsGet(trophyKey()))):""}</section>`;
}
function ranking(field: string, title: string, extraHead = "", eyebrow = "") {
  let all = scores();
  const tag = field === "total" ? "h1" : "h2";
  const scoredList = visible().filter((e) => !!s.rs[e.id]);
  const prevEps = scoredList.slice(0, -1);
  const prevAll =
    field === "total" && prevEps.length
      ? tally(s.players, prevEps, s.ps, s.rs, s.games, day(now()), seatOrder())
      : null;
  const rankOf = (map: Record<string, any>, id: string) =>
    1 + Object.values(map).filter((o: any) => o[field] > map[id][field]).length;
  return panel(
    (eyebrow ? `<div class="eyebrow standingsEyebrow">${eyebrow}</div>` : "") +
      `<${tag}>` +
      title +
      `</${tag}>` +
      extraHead +
      Object.keys(all)
        .sort((a, b) => (all[b] as any)[field] - (all[a] as any)[field])
        .map((i) => {
          const curRank = rankOf(all, i);
          let moveHtml = "";
          let deltaHtml = "";
          if (field === "total" && prevAll) {
            const epDiff = all[i].total - prevAll[i].total;
            if (epDiff > 0) deltaHtml = `<em class="pubDelta">+${epDiff}</em>`;
            else if (epDiff < 0) deltaHtml = `<em class="pubDelta neg">${epDiff}</em>`;
            else deltaHtml = `<em class="pubDelta"></em>`;
            const rDiff = rankOf(prevAll, i) - curRank;
            if (rDiff > 0) moveHtml = `<span class="rankMove up" aria-label="Up ${rDiff}">▲${rDiff}</span>`;
            else if (rDiff < 0) moveHtml = `<span class="rankMove down" aria-label="Down ${-rDiff}">▼${-rDiff}</span>`;
          }
          return `<div class="row line${i === s.id ? " isYouRow" : ""}"><span>${curRank}.　${badge(i)}${moveHtml}${field === "total" ? catchUpRowBadge(i, all[i]) : ""}</span><strong class="standingsScore"><span>${(all[i] as any)[field]} pts</span>${deltaHtml}</strong></div>`;
        })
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
          esc(x.round === "Series" ? "Series Predictions" : x.round) +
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
function modTagForLine(label: string) {
  if (label.includes("Safe Passage")) return "Safe Passage";
  if (label.includes("blocked by")) return "Blocked";
  if (label.includes("Poisoned Chalice")) return "Halved by Chalice";
  if (label.startsWith("Clean Sweep")) return "Clean Sweep";
  if (label.startsWith("Betrayal")) return "Betrayal";
  if (label.includes("Lone Wolf")) return "Lone Wolf";
  if (label.includes("Split Vote")) return "Split Vote";
  if (label.includes("Dagger")) return "Dagger";
  if (label.endsWith("returned")) return "Returned";
  if (label.endsWith("void")) return "Void";
  return "";
}
function pointsSourceBuckets(
  lines: { round: string; label: string; value: number }[],
) {
  let episodes = 0,
    chipsTwists = 0,
    seriesFinal = 0;
  const twistShorts = twistList.map((t) => t.short);
  for (const l of lines) {
    if (
      l.round === "Series" ||
      l.label.startsWith("All In") ||
      l.label.startsWith("Last Ones Standing")
    ) {
      seriesFinal += l.value;
    } else if (
      chips.some((c) => l.label.includes(c)) ||
      l.label.includes("Safe Passage") ||
      twistShorts.includes(l.label as any)
    ) {
      chipsTwists += l.value;
    } else {
      episodes += l.value;
    }
  }
  return { episodes, chipsTwists, seriesFinal };
}
function pointsSourceBar(
  lines: { round: string; label: string; value: number }[],
  gamesPts = 0,
) {
  if (!lines.length) return "";
  const b = pointsSourceBuckets(lines);
  const segs = [
    { cls: "seg-ep", label: "Episodes", val: b.episodes },
    { cls: "seg-chip", label: "Chips & twists", val: b.chipsTwists },
    { cls: "seg-series", label: "Series & Final", val: b.seriesFinal },
  ];
  const posSum = segs.reduce((acc, x) => acc + Math.max(0, x.val), 0);
  const hasNeg = segs.some((x) => x.val < 0);
  const bar =
    posSum > 0
      ? `<div class="splitBar" role="img" aria-label="${esc(segs.map((x) => `${x.label}: ${x.val > 0 ? "+" : ""}${x.val} pts`).join(", "))}">${segs
          .filter((x) => x.val > 0)
          .map(
            (x) =>
              `<span class="${x.cls}" style="width:${((x.val / posSum) * 100).toFixed(1)}%" title="${esc(x.label)}: +${x.val} pts"></span>`,
          )
          .join("")}</div>`
      : "";
  const legend = `<div class="splitLegend">${segs
    .map(
      (x) =>
        `<span><i class="${x.cls}" aria-hidden="true"></i>${esc(x.label)} <strong>${x.val > 0 ? "+" : ""}${x.val}</strong></span>`,
    )
    .join("")}</div>`;
  const note =
    hasNeg || gamesPts > 0
      ? `<p class="splitNote">${[
          hasNeg && "Bar shows positive point sources; deductions appear below.",
          gamesPts > 0 &&
            `Daily games (${gamesPts} pts) count separately for Games Champion.`,
        ]
          .filter(Boolean)
          .join(" ")}</p>`
      : "";
  return bar + legend + note;
}
function groupedBreakdown(lines: ScoreLine[]) {
  if (!lines.length) {
    return "<p>Each pick, chip and bonus will appear here when scored.</p>";
  }
  const groups = new Map<string, { round: string; items: ScoreLine[] }>();
  for (const l of lines) {
    const g = groups.get(l.round) || { round: l.round, items: [] };
    g.items.push(l);
    groups.set(l.round, g);
  }
  const epKeys = [...groups.keys()]
    .filter((k) => /^\d+$/.test(k))
    .sort((a, b) => +b - +a);
  const ordered = [
    ...epKeys,
    ...[...groups.keys()].filter((k) => !/^\d+$/.test(k)),
  ];
  return `<div class="bdAccordion">${ordered
    .map((k, idx) => {
      const items = groups.get(k)!.items;
      const sum = items.reduce((t, x) => t + x.value, 0);
      const isLatestEp = idx === 0 && /^\d+$/.test(k);
      const hasSweep = items.some((x) => x.label.startsWith("Clean Sweep"));
      const bmTotal = hasSweep
        ? items
            .filter(
              (x) =>
                x.label.startsWith("Banishment") ||
                x.label.startsWith("Murder") ||
                x.label.startsWith("Lone Wolf") ||
                x.label.startsWith("Clean Sweep"),
            )
            .reduce((t, x) => t + x.value, 0)
        : 0;
      const hasLone = items.some((x) => x.label.startsWith("Lone Wolf"));
      const capped = hasSweep && hasLone && bmTotal === 60;
      const title = /^\d+$/.test(k) ? `Episode ${k}` : k;
      const isCatchUpEp = items.some((x) => x.catchUp);
      const isApprovedEp = items.some((x) => x.approved);
      const catchUpPill = isCatchUpEp
        ? ` <span class="modTag${isApprovedEp ? " catchUpApproved" : ""}">${isApprovedEp ? "Catch-up · Approved" : "Catch-up"}</span>`
        : "";
      return `<details${isLatestEp ? " open" : ""}><summary><span>${esc(title)}${catchUpPill}${capped ? ' <span class="modTag">Clean Sweep cap</span>' : ""}</span><strong>${sum > 0 ? "+" : ""}${sum} pts</strong></summary>${items
        .map((x) => {
          const tag = modTagForLine(x.label);
          return `<div class="row line"><span>${esc(x.label)}${tag ? ` <span class="modTag">${esc(tag)}</span>` : ""}</span><strong>${x.value > 0 ? "+" : ""}${x.value}</strong></div>`;
        })
        .join("")}</details>`;
    })
    .join("")}</div>`;
}
function buildChartData(allScores: ReturnType<typeof scores>): EpisodePoint[] {
  const vis = visible().filter((e) => !!s.rs[e.id]);
  if (!vis.length) return [];
  const refreshSet = new Set(normalizeChipRefreshEps(s.chipRefreshEps));
  const ids = s.players.filter((id) => allScores[id]);
  const running = Object.fromEntries(ids.map((id) => [id, 0]));
  const points: EpisodePoint[] = [];
  for (const ep of vis) {
    const r = s.rs[ep.id];
    const perPlayer = (id: string) =>
      allScores[id].lines
        .filter(
          (l) =>
            l.round === ep.id ||
            (l.round === "Series" &&
              (l.label === "Traitors removed" ? ep.final : ep.id === "1")),
        )
        .reduce((sum, l) => sum + l.value, 0);
    for (const id of ids) running[id] += perPlayer(id);
    const ranks = rankByScore(ids.map((id) => ({ id, score: running[id] })));
    const rawTwists = (r?.twists || []).map(twistLabel).filter(Boolean);
    points.push({
      epId: ep.id,
      label: `Ep ${ep.id}`,
      epPts: perPlayer(s.id),
      total: running[s.id] ?? 0,
      rank: ranks.get(s.id) ?? 1,
      playerCount: ids.length,
      hasTwist: rawTwists.length > 0,
      twistLabel: rawTwists.join(", "),
      isRefresh: refreshSet.has(+ep.id),
    });
  }
  return points;
}
function chartPanel(allScores: ReturnType<typeof scores>) {
  const pts = buildChartData(allScores);
  if (!pts.length) return "";
  if (pts.length < 2) return "";
  const activeIdx =
    chartSelectedIdx >= 0 && chartSelectedIdx < pts.length
      ? chartSelectedIdx
      : pts.length - 1;
  const selPt = pts[activeIdx];
  const tipText = selPt
    ? `${selPt.label}: ${selPt.epPts > 0 ? "+" : ""}${selPt.epPts} pts · Total ${selPt.total} pts · Rank #${selPt.rank}/${selPt.playerCount}${selPt.isRefresh ? " · Chip refresh" : ""}${selPt.hasTwist ? " · Twist: " + selPt.twistLabel : ""}`
    : "Tap or drag across episodes to inspect.";
  return panel(
    `<div class="chartHead"><h2>Score history</h2><div class="modeSwitch" role="group" aria-label="Chart metric"><button type="button" class="pill${chartMode === "points" ? " active" : ""}" data-act="chartMode:points" aria-pressed="${chartMode === "points"}">Points</button><button type="button" class="pill${chartMode === "rank" ? " active" : ""}" data-act="chartMode:rank" aria-pressed="${chartMode === "rank"}">Rank</button></div></div>` +
      `<div class="chartWrap"><canvas id="epChart" aria-label="Episode by episode ${chartMode === "points" ? "points" : "rank"} chart"></canvas></div>` +
      `<p id="epChartTip" class="chartTip" role="status" aria-live="polite">${esc(tipText)}</p>` +
      `<div class="chartFootStack">${btn("card:chart", "Share chart", "quiet")}</div>`,
  );
}
function wireChart() {
  const canvas = document.getElementById("epChart") as HTMLCanvasElement | null;
  if (!canvas || page !== "League") return;
  const pts = buildChartData(scores());
  if (!pts.length) return;
  const w = Math.max(260, Math.min(640, canvas.parentElement?.clientWidth || 320));
  const h = w < 380 ? 220 : 260;
  const selIdx =
    chartSelectedIdx >= 0 && chartSelectedIdx < pts.length
      ? chartSelectedIdx
      : pts.length - 1;
  chartHits = drawEpisodeChart(canvas, pts, chartMode, selIdx, w, h);
  canvas.style.width = w + "px";
  canvas.style.height = h + "px";
  if (canvas.dataset.wired) return;
  canvas.dataset.wired = "1";
  const selectAt = (clientX: number, clientY: number) => {
    const rect = canvas.getBoundingClientRect();
    const x = clientX - rect.left;
    const y = clientY - rect.top;
    let best = -1,
      bestDist = Infinity;
    for (const hit of chartHits) {
      const dist = Math.hypot(hit.x - x, hit.y - y);
      if (dist < bestDist) {
        bestDist = dist;
        best = hit.idx;
      }
    }
    if (best >= 0 && best !== chartSelectedIdx) {
      chartSelectedIdx = best;
      const curPts = buildChartData(scores());
      const cur = curPts[best];
      const cw = Math.max(260, Math.min(640, canvas.parentElement?.clientWidth || 320));
      const ch = cw < 380 ? 220 : 260;
      chartHits = drawEpisodeChart(canvas, curPts, chartMode, best, cw, ch);
      const tip = document.getElementById("epChartTip");
      if (tip && cur) {
        tip.textContent = `${cur.label}: ${cur.epPts > 0 ? "+" : ""}${cur.epPts} pts · Total ${cur.total} pts · Rank #${cur.rank}/${cur.playerCount}${cur.isRefresh ? " · Chip refresh" : ""}${cur.hasTwist ? " · Twist: " + cur.twistLabel : ""}`;
      }
    }
  };
  canvas.addEventListener("pointerdown", (ev) => selectAt(ev.clientX, ev.clientY));
  canvas.addEventListener("mousemove", (ev) => {
    if (ev.buttons === 0) selectAt(ev.clientX, ev.clientY);
  });
}
let cardFile: File | undefined,
  cardTitle = "";
function spoilerCapNote() {
  const vis = visible().filter((e) => !!s.rs[e.id]);
  const last = vis[vis.length - 1];
  return last
    ? `Includes results up to Episode ${last.id}. May spoil friends who haven’t caught up.`
    : "No episodes scored yet.";
}
function sharing() {
  return panel(
    '<h3>Share the scores</h3><p>Preview a card before sharing. Only player names and scores appear, with no cast, picks or invite link.</p><div class="shareGrid">' +
      btn("card:episode", "This episode") +
      btn("card:week", "This week") +
      btn("card:series", "Full series") +
      btn("card:chart", "Points chart") +
      '</div><dialog id="shareDialog" class="shareDialog" closedby="any" aria-labelledby="shareDialogTitle"><div class="dialogHead"><h3 id="shareDialogTitle">Share preview</h3>' +
      btn("closeCard", "Close", "quiet", "Close share preview") +
      '</div><div class="chips shareModes" role="group" aria-label="Card timeframe">' +
      (["episode", "week", "series", "chart"] as const)
        .map(
          (m) =>
            `<button type="button" class="pill${shareMode === m ? " active" : ""}" data-act="card:${m}" aria-pressed="${shareMode === m}">${m === "episode" ? "Episode" : m === "week" ? "Week" : m === "series" ? "Series" : "Chart"}</button>`,
        )
        .join("") +
      '</div><p class="spoilerNote" id="shareSpoilerNote">' +
      esc(spoilerCapNote()) +
      '</p><div class="shareCanvasWrap"><canvas id="shareCanvas" aria-label="Share card preview"></canvas></div><div class="chips">' +
      btn("sendCard", "Share image", "primary") +
      btn("copyCard", "Copy PNG") +
      btn("saveCard", "Save PNG", "quiet") +
      "</div></dialog>",
  );
}
function wireShareDialog(dialog: HTMLDialogElement) {
  if (dialog.dataset.wired) return;
  dialog.dataset.wired = "1";
  dialog.addEventListener("close", () => {
    cardFile = undefined;
  });
  // Fallback for browsers without <dialog closedby="any"> support (e.g. Safari)
  if (!("closedBy" in HTMLDialogElement.prototype)) {
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const inside =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;
      if (!inside) dialog.close();
    });
  }
}
async function preview(which: string) {
  if (sealed() || page !== "League") return;
  const dialog = document.getElementById(
    "shareDialog",
  ) as HTMLDialogElement | null;
  const canvas = document.getElementById(
    "shareCanvas",
  ) as HTMLCanvasElement | null;
  if (!dialog || !canvas) return;
  wireShareDialog(dialog);
  const mode: "episode" | "week" | "series" | "chart" =
    which === "episode" || which === "week" || which === "chart"
      ? which
      : "series";
  shareMode = mode;
  dialog.querySelectorAll<HTMLButtonElement>(".shareModes button").forEach((b) => {
    const active = b.dataset.act === "card:" + mode;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  const noteEl = document.getElementById("shareSpoilerNote");
  const spoilerNote = spoilerCapNote();
  if (noteEl) noteEl.textContent = spoilerNote;
  cardFile = undefined;
  if (!dialog.open) {
    if (typeof dialog.showModal === "function") dialog.showModal();
    else dialog.setAttribute("open", "");
  }
  const all = scores();
  let file: File;
  if (mode === "chart") {
    const pts = buildChartData(all);
    file = await exportChartPng({
      points: pts,
      mode: chartMode,
      leagueName: s.leagueName || "Trust No One",
      playerName: cap(s.id),
      note: demo ? "Rehearsal · fictional league" : spoilerNote,
      canvas,
    });
    cardTitle = "Trust No One · " + cap(s.id) + " progress";
  } else {
    const vis = visible();
    const curWeek = week(day(now()));
    const scoredEps = vis.filter((e) => !!s.rs[e.id]);
    const hasCurWeek = scoredEps.some((e) => week(e.date) === curWeek);
    const weekStart =
      hasCurWeek || !scoredEps.length
        ? curWeek
        : week(scoredEps[scoredEps.length - 1].date);
    const card: Card = buildRecapCard({
      mode,
      scores: all,
      episodes: vis,
      players: s.players,
      viewerId: s.id,
      leagueName: s.leagueName || "Trust No One",
      weekStart,
      formatCap: cap,
      spoilerNote,
      demo,
    });
    file = await paint(card, canvas);
    cardTitle = "Trust No One · " + card.title;
  }
  if (!dialog.isConnected || !dialog.open || sealed()) return;
  cardFile = file;
}
function league() {
  let all = scores(),
    done = visible().some((e) => e.final && s.rs[e.id]);
  const rankedForm = s.players
    .filter((i) => all[i].n >= 3)
    .sort((a, b) => all[b].formAvg - all[a].formAvg || all[b].n - all[a].n);
  const unrankedForm = s.players.filter((i) => all[i].n > 0 && all[i].n < 3);
  const formPanel = panel(
    "<h2>League Form</h2>" +
      '<p class="formLead">Average points per episode (excludes series bonuses &amp; final wagers).</p>' +
      '<p class="formSub">3 scored episodes needed to rank.</p>' +
      (rankedForm.length
        ? `<ol class="board">${rankedForm
            .map((i) => {
              const place =
                1 +
                rankedForm.filter((x) => all[x].formAvg > all[i].formAvg)
                  .length;
              return `<li class="${i === s.id ? "me" : ""}"><span>${place}. ${esc(cap(i))} <small>(${all[i].n} eps)</small></span><strong>${all[i].formAvg.toFixed(1)} avg</strong></li>`;
            })
            .join("")}</ol>`
        : '<p class="formEmpty">No player has 3 scored episodes yet.</p>') +
      (unrankedForm.length
        ? `<p><small>Not yet ranked (&lt;3 eps): ${unrankedForm.map((i) => `${esc(cap(i))} (${all[i].n}/3)`).join(", ")}</small></p>`
        : ""),
  );
  const myScore = all[s.id];
  const gamesStat =
    myScore && (myScore.games > 0 || myScore.gamesRaw > 0)
      ? panel(
          `<h2>Your Games stats</h2><p>Games Champion score (best 5 days/week): <strong>${myScore.games} pts</strong> · Personal raw total: <strong>${myScore.gamesRaw} pts</strong></p>`,
        )
      : "";
  const topTotal = s.players.length
    ? Math.max(...s.players.map((i) => all[i]?.total ?? 0))
    : 0;
  const champions = done
    ? s.players.filter((i) => (all[i]?.total ?? 0) === topTotal)
    : [];
  const championBanner =
    done && champions.length
      ? panel(
          `<div class="championBanner"><div class="eyebrow">🏆 Series Champion${champions.length > 1 ? "s" : ""}</div><h2>${esc(champions.map(cap).join(" & "))}</h2><p><strong>${topTotal} pts</strong> · Crowned at the Final Round Table</p></div>`,
        )
      : "";
  const catchUpToggle = hasUnapprovedCatchUp()
    ? `<div class="modeSwitch catchUpToggle" role="group" aria-label="Standings mode"><button type="button" class="pill${!showCatchUp ? " active" : ""}" data-act="catchUpView:strict" aria-pressed="${!showCatchUp}">Strict</button><button type="button" class="pill${showCatchUp ? " active" : ""}" data-act="catchUpView:all" aria-pressed="${showCatchUp}">Include catch-up</button></div>`
    : "";
  const scoredEps = visible().filter((e) => !!s.rs[e.id]);
  const hasScored = scoredEps.length > 0;
  const showAwards = done || scoredEps.length >= 4 || lsGet("tno_showAwards") === "1";
  const standingsEyebrow =
    `<div class="standingsMeta"><span>${esc(s.leagueName || "")}</span><span class="epPill">${s.seen ? "After Episode " + s.seen : "Before Episode 1"}</span></div>`;
  if (!hasScored) {
    const ep1 = s.eps.find((e) => e.id === "1");
    const rosterRows = s.players
      .map((i) => {
        const ready = !!(ep1 && (s.submitted[i] === ep1.id || s.ps[ep1.id]?.[i]));
        return (
          '<div class="row line"><span>' +
          badge(i) +
          (i === s.id ? " <small>(You)</small>" : "") +
          '</span><span class="pill ' +
          (ready ? "ok" : "warn") +
          '">' +
          (ready ? "Ready" : "Pending") +
          "</span></div>"
        );
      })
      .join("");
    return (
      panel(
        `<div class="eyebrow standingsEyebrow">${standingsEyebrow}</div>` +
          `<div class="leagueHeading"><h1>League Standings</h1>
            ${s.players.length < 3 ? btn("Invite", "Invite friends") : ""}</div>` +
          `<p class="rosterCount">${s.players.length} member${s.players.length === 1 ? "" : "s"} in this league · Episode 1 status</p>` +
          `<div class="memberList">${rosterRows}</div>`,
      ) +
      freshnessBadge() +
      gamesStat +
      panel(
        `<div class="leagueHeading"><h2>Once Episode 1 airs</h2>${btn("rules", "Full rules", "quiet")}</div>` +
          "<p>Standings, League Form, awards, and shareable score cards unlock as soon as Episode 1 results are confirmed.</p>",
      ) +
      moreLeaguesPanel()
    );
  }
  return (
    championBanner +
    ranking(
      "total",
      "League Standings",
      catchUpToggle,
      standingsEyebrow,
    ) +
    freshnessBadge() +
    chartPanel(all) +
    (scoredEps.length >= 2 ? formPanel : "") +
    gamesStat +
    sharing() +
    (showAwards
      ? panel(
      "<h2>" +
        (done ? "Final ceremony" : "Award holders") +
        "</h2>" +
        Object.entries<string>(leagueAwards(s.players, s.late, s.ps))
          .map(([title, k]) => {
            let ids =
              k === "avg"
                ? s.players.filter((x) => s.late.includes(x) && all[x]?.n)
                : s.players.filter(
                    (x) => all[x].n || (k === "games" && all[x].games),
                  );
            let best = ids.length
              ? Math.max(...ids.map((i) => (all[i] as any)[k]))
              : 0;
            return (
              '<div class="line flip"><strong>' +
              title +
              "</strong><br>" +
              ((best > 0 &&
                ids
                  .filter((i) => (all[i] as any)[k] === best)
                  .map(cap)
                  .join(", ")) ||
                (done ? "No winner" : "Pending")) +
              (best > 0 ? " · " + best : "") +
              "</div>"
            );
          })
          .join(""),
    )
      : "") +
    panel(
      "<h3>Your points · " +
        all[s.id].total +
        "</h3>" +
        (myScore?.n
          ? `<p><small>${myScore.n} episode${myScore.n === 1 ? "" : "s"} · ${myScore.ban} banishment${myScore.ban === 1 ? "" : "s"} · ${myScore.kill} murder${myScore.kill === 1 ? "" : "s"}</small></p>`
          : "") +
        pointsSourceBar(all[s.id].lines, all[s.id].games) +
        groupedBreakdown(all[s.id].lines) + btn("rules", "Full rules", "quiet"),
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
          commissionerNote(e) +
          (r
            ? '<p class="flip">' +
              Object.entries(r)
                .filter(
                  ([k, v]) =>
                    (Array.isArray(v) ? v.length > 0 : String(v)) &&
                    (!["removed", "side", "last"].includes(k) || e.final) &&
                    !["earlyExit", "earlyReturn"].includes(k),
                )
                .map(
                  ([k, v]) =>
                    labels[k] +
                    " · " +
                    esc(
                      k === "twists" && Array.isArray(v)
                        ? v.map(twistLabel).join(", ")
                        : Array.isArray(v)
                          ? v.join(", ")
                          : v,
                    ),
                )
                .join("<br>") +
              "</p>"
            : "") +
          (e.id === "1"
            ? "<details><summary>Series twists status</summary>" +
              twistList
                .map(
                  (t) =>
                    '<div class="row line"><span>' +
                    esc(t.short) +
                    "</span><strong>" +
                    (esc(twistOutcome(t.key)) || redacted()) +
                    "</strong></div>",
                )
                .join("") +
              "</details>"
            : "") +
          s.players
            .map((i) => {
              let p = s.ps[e.id]?.[i];
              if (!p) return "";
              const approved = isCatchUpApproved(e.id, i);
              const excluded = !!p.catchUp && !approved && !showCatchUp;
              const pill = p.catchUp
                ? ` <span class="modTag${approved ? " catchUpApproved" : ""}">${approved ? "Catch-up · Approved" : "Catch-up"}</span>`
                : "";
              const approveBtn =
                p.catchUp && s.admin
                  ? " " +
                    btn(
                      `toggleApprove:${e.id}|${i}`,
                      approved ? "Revoke approval" : "Approve",
                      "quiet",
                    )
                  : "";
              const origNames = resolveOriginalTraitors(p, seatOrder()).names;
              const mainCells: Array<{ l: string; v: string; cls?: string }> = [];
              if (p.ban) mainCells.push({ l: "Banished", v: p.ban, cls: r?.ban?.length ? (r.ban.includes(p.ban) ? " hit" : " miss") : "" });
              if (p.kill) mainCells.push({ l: "Murdered", v: p.kill, cls: r?.kill?.length ? (r.kill.includes(p.kill) ? " hit" : " miss") : "" });
              if (p.offer) mainCells.push({ l: "Recruitment", v: p.offer });
              if (p.shield) mainCells.push({ l: "Shield", v: p.shield, cls: r?.shield?.length ? (r.shield.includes(p.shield) ? " hit" : " miss") : "" });
              if (p.chip) {
                const chipTxt = ["Dagger", "Split Vote"].includes(p.chip)
                  ? `${p.chip} (${labels[p.target]})`
                  : [chips[3], chips[4]].includes(p.chip) && p.rival
                    ? `${p.chip} (vs ${cap(p.rival)})`
                    : p.chip;
                mainCells.push({ l: "Chip", v: chipTxt });
              }
              if (p.extra) mainCells.push({ l: "2nd Guess", v: p.extra });
              if (p.personalShield && !e.final) mainCells.push({ l: "Protection", v: "Safe Passage" });
              if (origNames.length) {
                const oHits = r?.original?.length ? origNames.filter((n) => r.original.includes(n)).length : 0;
                mainCells.push({
                  l: "Starting Traitors",
                  v: origNames.join(", ") + (oHits > 0 ? ` (${oHits} ✓)` : ""),
                  cls: r?.original?.length ? (oHits > 0 ? " hit" : " miss") : "",
                });
              }
              if (e.id === "1") {
                const hasOrig = !!r?.original?.length;
                const countOk = hasOrig && p.count === r.original.length;
                mainCells.push({
                  l: "Starting Count",
                  v: `${p.count}${hasOrig ? (countOk ? " ✓" : " ✗") : ""}`,
                  cls: hasOrig ? (countOk ? " hit" : " miss") : "",
                });
                mainCells.push({ l: "Traitors Removed (Series)", v: `${p.removed} · by end` });
              }
              if (e.final) mainCells.push({ l: "All In", v: `${p.side} (${p.stake} pts)` });
              if (e.final && p.last.length) mainCells.push({ l: "Prize Winners", v: p.last.join(", ") });

              const twistCells = e.id === "1"
                ? twistList
                    .filter((t) => p[t.key])
                    .map(
                      (t) =>
                        `<div class="revCell"><span class="revLbl">${esc(t.short)}</span><strong class="revVal resValSm">${esc(t.key === "earlyRemoval" ? earlyRemovalLabel(p[t.key]) : p[t.key])}</strong></div>`,
                    )
                    .join("")
                : "";
              return (
                '<div class="resPlayerCard"><div class="resPlayerHead"><span>' +
                badge(i) +
                pill +
                '</span><strong class="resPts">' +
                (excluded
                  ? "Excluded (strict)"
                  : r
                    ? linesFor(i, e).reduce((t, l) => t + l.value, 0) + " pts"
                    : "…") +
                "</strong></div>" +
                approveBtn +
                (mainCells.length
                  ? `<div class="reviewSummaryGrid resGrid">${mainCells
                      .map(
                        (c) =>
                          `<div class="revCell"><span class="revLbl">${esc(c.l)}</span><strong class="revVal resValSm${c.cls || ""}">${esc(c.v)}</strong></div>`,
                      )
                      .join("")}</div>`
                  : "") +
                (twistCells
                  ? `<details class="resTwistDrop"><summary>Series twists (${twistList.filter((t) => p[t.key]).length})</summary><div class="reviewSummaryGrid resGrid">${twistCells}</div></details>`
                  : "") +
                (r && !excluded
                  ? "<details><summary>How this scored</summary>" +
                        breakdown(linesFor(i, e)) +
                        "</details>"
                      : "") +
                    "</div>"
              );
            })
            .join("") +
          "</details>"
        );
      })
      .join("") +
    moreLeaguesPanel()
  );
}
let invitationPreloaded = false;
function preloadInviteImage() {
  if (invitationPreloaded) return;
  invitationPreloaded = true;
  const img = new Image();
  img.src = "./v2/cliff-share.jpg";
}
const recoveryStorageKey = (leagueId: string, id: string) =>
  "recovery:" + (leagueId || "legacy") + ":" + id;
function saveRecoveryCode(leagueId: string, id: string, codeVal: string) {
  if (!codeVal) return;
  try {
    localStorage.setItem(recoveryStorageKey(leagueId, id), codeVal);
  } catch {}
}
function getRecoveryCode(leagueId: string, id: string) {
  try {
    return localStorage.getItem(recoveryStorageKey(leagueId, id)) || "";
  } catch {
    return "";
  }
}
function moreLeaguesPanel() {
  if (!cloud || demo) return "";
  return panel(
    '<div class="eyebrow">More leagues</div>' +
      "<h2>Start or join another league</h2>" +
      "<p>Playing with work, family, or another group? Create or join another league yourself, or send a friend a link to host their own.</p>" +
      '<div class="inviteActions">' +
      btn("flow:create1", "Create a new league", "primary") +
      '<div class="actionPair">' +
      btn("flow:joinCode", "Join another league") +
      btn("shareCreate", "Share host link") +
      "</div></div>" +
      '<details class="linkReveal"><summary>Show “host your own” link</summary>' +
      input("createUrl", "Create a league link", createUrl(), "readonly") +
      "</details>",
  );
}
function invite() {
  preloadInviteImage();
  const formattedMsg = esc(message()).replace(/\*([^*]+)\*/g, "<strong>$1</strong>");
  return (
    panel(
      `<div class="eyebrow">${esc(s.leagueName || "Your league")}</div>` +
        '<h2>Invite friends to predict</h2>' +
        '<div class="inviteActions">' +
        btn("share", "Share invitation", "primary") +
        '<div class="actionPair">' +
        btn("copy", "Copy invite link") +
        btn("saveInvite", "Save card") +
        "</div></div>" +
        '<div class="invitePreview">' +
        '<img class="invite-card" width="1200" height="630" src="./v2/cliff-share.jpg?v=4" alt="Gerald the owl watches over a sealed letter above a misty loch.">' +
        '<div class="invitePreviewMsg">' +
        formattedMsg +
        "</div>" +
        btn("previewInvite", "▷ Preview invite experience", "previewBtn") +
        "</div>" +
        '<p class="inviteFoot"><small>Share sends the message and link together. Save card exports an image to send alongside it.</small></p>' +
        '<details class="linkReveal"><summary>Show raw invite link</summary>' +
        input("url", "Private invitation link", url(), "readonly") +
        "</details>",
    ) +
    moreLeaguesPanel()
  );
}
const url = () => location.origin + location.pathname + "?series=5&v=4#" + s.code;
const createUrl = () => location.origin + location.pathname + "?create=1";
const createMessage = () =>
  `🦉 *Fancy running your own Traitors predictions league?*

Set one up for your group in 30 seconds on Trust No One:`;
const fmtShareLock = (ms: number) =>
  `${fmtUkShortTime(ms)}, ${new Date(ms).toLocaleDateString("en-GB", {
    timeZone: "Europe/London",
    weekday: "short",
    day: "numeric",
    month: "short",
  })}`;
const message = () =>
  `🦉 *An invitation has arrived.*

You've been invited to join *${s.leagueName || "Trust No One"}*.

You talk the talk about what will happen each series. Now it's time to put it to the test.

Open your invite to begin...`;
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
  const shortlists = s.eps
    .filter((ep) => lock(ep) > now())
    .map((ep) => ({ ep, sl: readShortlist(feed!, ep.id, s.cast) }))
    .filter((x): x is { ep: Episode; sl: NonNullable<ReturnType<typeof readShortlist>> } => !!x.sl);
  return (
    '<h3>Broadcast checks</h3><p>UK times · New 8pm dates sync automatically. Check changes, uncertain finales and departures below.</p>' +
    '<div class="monitorSources">' +
    `<div><a href="https://www.tvmaze.com/seasons/191161/the-traitors-season-5" target="_blank" rel="noreferrer">TVmaze</a><span>${esc(stamp(feed.scheduleAt))}</span></div>` +
    `<div><span>Wikipedia</span><span>${esc(stamp(feed.resultsAt))}</span></div>` +
    `<div><span>Radio Times</span><span>${esc(stamp(feed.newsAt))}</span></div>` +
    "</div>" +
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
          (d.final
            ? " · Final"
            : !feed?.dates?.[String(+d.id + 1)]
              ? " · Check if final"
              : "") +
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
    (shortlists.length
      ? shortlists
          .map(({ ep, sl }) => {
            const parts: string[] = [];
            if (sl.ban.length) parts.push(`Banishment (${sl.ban.length}): ${sl.ban.join(", ")}`);
            if (sl.kill.length) parts.push(`Murder (${sl.kill.length}): ${sl.kill.join(", ")}`);
            return (
              '<div class="row line"><span><strong>Prepped for Ep ' +
              esc(ep.id) +
              "</strong> · " +
              esc(parts.join(" · ")) +
              "</span>" +
              btn("applyShortlist:" + ep.id, "Apply shortlist", "primary") +
              "</div>"
            );
          })
          .join("")
      : "") +
    btn("monitor", "Refresh listings", "quiet")
  );
}
async function monitor(force = false) {
  if (demo || !s.id || !s.isSeriesAdmin || !cloud || checking) return;
  const box = document.querySelector<HTMLElement>("#monitor");
  if (force || Date.now() - checkedAt > 600000) {
    checking = true;
    try {
      const res = await fetch("./broadcast.json", { cache: "no-store" });
      if (!res.ok) throw Error();
      const listings: Feed = await res.json();
      if (!s.isSeriesAdmin || !s.id) return;
      feed = listings;
      const extra = additions(listings, s.eps, Date.now());
      if (extra.length && (await cloud.appendDates(s.eps, extra))) {
        record("Added episode dates " + extra.map((e) => e.id).join(", "));
        pending = true;
        if (page === "Admin") {
          const monitorBox = document.getElementById("monitor");
          if (monitorBox)
            monitorBox.insertAdjacentHTML(
              "beforebegin",
              btn("checkRound", "Load new dates", "primary"),
            );
        }
        toast("New episode dates added. Check the schedule for details.");
      }
      checkedAt = Date.now();
    } catch {
      if (box)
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
  const nextEp = next();
  const hasSchedule = s.eps.length > 0;
  const hasCast = s.cast.length > 0;
  const hasFirstPicks = !!(
    s.eps[0] &&
    (s.ps[s.eps[0].id]?.[s.id] || s.submitted[s.id])
  );
  const checklistDone = hasSchedule && hasCast && hasFirstPicks && !!s.code;

  const chk = (ok: boolean) =>
    `<span class="goldCheck${ok ? " checked" : ""}" aria-hidden="true">${ok ? "✓" : ""}</span>`;
  const checklistBody = `<div class="checklist">
          <div class="checkItem done">${chk(true)}<span>League created · <strong>${esc(s.leagueName)}</strong></span></div>
          <div class="checkItem ${hasSchedule ? "done" : ""}">${chk(hasSchedule)}<span>${hasSchedule ? "Episode schedule available" : "Awaiting episode schedule" + (s.isSeriesAdmin || demo ? " " + btn("adminTab:Episodes", "Install dates →", "quiet") : "")}</span></div>
          <div class="checkItem ${s.code ? "done" : ""}">${chk(!!s.code)}<span>Invitation ready</span></div>
          <div class="checkItem ${hasCast ? "done" : ""}">${chk(hasCast)}<span>${hasCast ? "Cast announced" : "Awaiting cast announcement" + (s.isSeriesAdmin || demo ? " " + btn("adminTab:Advanced", "Enter cast →", "quiet") : "")}</span></div>
          <div class="checkItem ${hasFirstPicks ? "done" : ""}">${chk(hasFirstPicks)}<span>${hasFirstPicks ? "First predictions submitted" : "Make your first predictions" + " " + btn("Picks", "Make picks →", "quiet")}</span></div>
        </div>`;
  const pendingEp = s.eps.find((ep) => lock(ep) <= now() && !s.rs[ep.id]);
  const nextOpenEp = s.eps.find((ep) => lock(ep) > now());
  const checklist = checklistDone
    ? pendingEp && (s.isSeriesAdmin || demo)
      ? panel(
          `<div class="row line"><span><strong>Ep ${esc(pendingEp.id)} locked (after ${esc(millisToUkTime(lock(pendingEp)))})</strong> · Ready to enter results &amp; open Vote Now</span>` +
            (adminTab === "Results"
              ? ""
              : btn("adminTab:Results", "Enter Ep " + pendingEp.id + " results →", "primary")) +
            `</div>`,
        )
      : (s.seen > 0
          ? nextOpenEp
            ? (() => {
                const subCount = s.players.filter(
                  (id) => s.submitted[id] === nextOpenEp.id || s.ps[nextOpenEp.id]?.[id],
                ).length;
                return `<div class="adminStatusLine"><strong>Episode ${esc(nextOpenEp.id)} voting open</strong><span>${subCount} of ${s.players.length} submitted</span></div>`;
              })()
            : `<div class="adminStatusLine"><strong>Series complete</strong><span>All episodes scored</span></div>`
          : `<details class="checklistDone"><summary>Host setup complete ✓</summary>${checklistBody}</details>`) +
        (() => {
          const lastScored = visible().filter((ep) => !!s.rs[ep.id]).pop();
          return lastScored
            ? `<div class="chips" style="margin:0 0 10px">${btn("replay:" + lastScored.id, "Replay Ep " + lastScored.id + " recap", "quiet")}${btn("toggleAwards", lsGet("tno_showAwards") === "1" ? "Hide Award Holders" : "Show Award Holders", "quiet")}</div>`
            : "";
        })()
    : panel(`<div class="eyebrow">Host setup checklist</div>${checklistBody}`);

  const tabs: Array<"League" | "Episodes" | "Results" | "Advanced"> =
    s.isSeriesAdmin || demo
      ? ["League", "Episodes", "Results", "Advanced"]
      : ["League", "Advanced"];
  if (!tabs.includes(adminTab)) adminTab = "League";
  const subNav =
    '<nav class="adminTabs" aria-label="Admin sections">' +
    tabs
      .map(
        (t) =>
          `<button type="button" data-act="${esc("adminTab:" + t)}" class="${adminTab === t ? "active" : ""}"${adminTab === t ? ' aria-current="page"' : ""}>${esc(t === "Advanced" && !s.isSeriesAdmin && !demo ? "Manage" : t)}</button>`,
      )
      .join("") +
    "</nav>";

  let sectionBody = "";
  if (adminTab === "League") {
    const submittedCount = nextEp
      ? s.players.filter(
          (p) => s.submitted[p] === nextEp.id || s.ps[nextEp.id]?.[p],
        ).length
      : 0;
    const catchUpItems = visible().flatMap((ep) =>
      s.players
        .filter((pid) => s.ps[ep.id]?.[pid]?.catchUp)
        .map((pid) => ({
          epId: ep.id,
          pid,
          approved: isCatchUpApproved(ep.id, pid),
        })),
    );
    const honourPanel = panel(
      `<h2>Catch-up honour system</h2>` +
        `<p>Let players who missed a live lock submit blind picks up to 1 hour before the next episode (closed in Final week). Chips and Safe Passage are disabled. Main standings stay strict unless you approve a pick below.</p>` +
        `<div class="chips">${btn("toggleHonour", s.honourCatchUp ? "Disable catch-up picks" : "Enable catch-up picks", s.honourCatchUp ? "" : "primary")}</div>` +
        `<small>Status: <strong>${s.honourCatchUp ? "Enabled" : "Off (strict live lock only)"}</strong></small>`,
    );
    const approvalsPanel = catchUpItems.length
      ? panel(
          `<h2>Catch-up approvals</h2><p><small>Approve an episode when a player had a genuine reason to watch late so it counts toward strict standings.</small></p>` +
            catchUpItems
              .map(
                (item) =>
                  `<div class="row line"><span>Ep ${esc(item.epId)} · ${badge(item.pid)} <span class="modTag${item.approved ? " catchUpApproved" : ""}">${item.approved ? "Approved" : "Pending"}</span></span>${btn(`toggleApprove:${item.epId}|${item.pid}`, item.approved ? "Revoke" : "Approve", item.approved ? "quiet" : "primary")}</div>`,
              )
              .join(""),
        )
      : "";
    const todayDate = day(now());
    const activityRows = s.players
      .map((i) => {
        const isMe = i === s.id;
        const nextReady = nextEp
          ? s.submitted[i] === nextEp.id || !!s.ps[nextEp.id]?.[i]
          : false;
        const playerGames = s.games.filter((g) => g.id === i && g.date <= todayDate);
        const todayGames = playerGames.filter((g) => g.date === todayDate);
        const todayPts = todayGames.reduce((sum, g) => sum + (g.score || 0), 0);
        const lastGameDate = playerGames.length
          ? playerGames.reduce((max, g) => (g.date > max ? g.date : max), "")
          : "";
        const items: string[] = [];
        if (nextEp) {
          items.push(
            nextReady
              ? `Saved Episode ${nextEp.id} picks`
              : `Episode ${nextEp.id} picks pending`,
          );
        }
        if (todayGames.length) {
          items.push(
            `Today's Castle Trials: ${todayGames.length}/4 (${todayPts} pts)`,
          );
        } else if (lastGameDate) {
          items.push(`Last Castle Trial: ${lastGameDate}`);
        } else {
          items.push("No Castle Trials played yet");
        }
        if (s.late.includes(i)) items.push("Late joiner");
        return (
          '<div class="activityRow">' +
          '<div class="activityHead">' +
          badge(i) +
          (isMe ? " <small>(You)</small>" : "") +
          "</div>" +
          '<div class="activityMeta">' +
          items.map((t) => `<span>${esc(t)}</span>`).join(" · ") +
          "</div></div>"
        );
      })
      .join("");
    const activityPanel = panel(
      "<h2>League activity</h2>" +
        '<p class="activityNote">Spoiler-free summary per player. Picks, chips, and twists stay hidden until lock and reveal.</p>' +
        `<div class="activityList">${activityRows}</div>`,
    );
    sectionBody =
      panel(
        `<h2>${esc(s.leagueName)}</h2>
        <small>Roster synced · <span id="syncTime">${synced || "Connecting…"}</span></small>
        <p>${s.players.length} member${s.players.length === 1 ? "" : "s"}${nextEp ? ` · <strong>${submittedCount} of ${s.players.length}</strong> submitted for Episode ${nextEp.id}` : ""}</p>
        <div class="inviteActions">${btn("share", "Share invitation", "primary")}<div class="actionPair">${btn("copy", "Copy invite link")}${btn("remind", "Copy reminder")}</div></div>
        <div class="eyebrow memberHead">Members</div><div class="memberList">` +
          s.players
            .map((i) => {
              const ready = nextEp
                ? s.submitted[i] === nextEp.id || !!s.ps[nextEp.id]?.[i]
                : false;
              const isMe = i === s.id;
              return (
                '<div class="row line memberRow' +
                (nextEp ? "" : " noStatus") +
                '"><span class="memberName">' +
                badge(i) +
                (isMe ? " <small>(You)</small>" : "") +
                "</span>" +
                (nextEp
                  ? '<span class="statusPill ' +
                    (ready ? "ready" : "waiting") +
                    '">' +
                    (ready ? "Submitted" : "Pending") +
                    "</span>"
                  : "") +
                '<span class="memberAction">' +
                (!isMe
                  ? btn("remove:" + i, "Remove", "quiet", "Remove " + cap(i))
                  : "") +
                "</span></div>"
              );
            })
            .join("") +
          "</div>",
      ) +
      activityPanel +
      honourPanel +
      approvalsPanel;
  } else if (adminTab === "Episodes") {
    const refreshEps = normalizeChipRefreshEps(s.chipRefreshEps);
    const roundRanges: string[] = [];
    let startEp = 1;
    refreshEps.forEach((epNum, idx) => {
      const label = ["Round I", "Round II", "Round III", "Round IV", "Round V"][idx];
      roundRanges.push(`${label}: Ep ${startEp}–${epNum - 1}`);
      startEp = epNum;
    });
    roundRanges.push(
      `${["Round I", "Round II", "Round III", "Round IV", "Round V"][refreshEps.length]}: Ep ${startEp}+`,
    );
    const lockedEp = !!(e && lock(e) <= now());
    sectionBody =
      panel(
        "<h2>Episode schedule</h2>" +
          (s.isSeriesAdmin && !demo
            ? '<div id="monitor">' + monitorPanel() + "</div>"
            : "") +
          (!s.isSeriesAdmin && !demo
            ? "<p>The episode schedule is maintained centrally for all leagues and updates automatically.</p>"
            : "") +
          (!s.eps.length && (s.isSeriesAdmin || demo)
            ? btn("seed", "Install the first five dates", "primary")
            : "") +
          s.eps
            .map(
              (a, i) =>
                '<div class="row line epRow"><span>Ep ' +
                a.id +
                " · " +
                time(a) +
                (a.final ? " · Final" : "") +
                (a.noBan ? " · Banishment closed" : "") +
                (a.closed ? " · Murder closed" : "") +
                (a.banPool?.length ? ` · Ban shortlist (${a.banPool.length})` : "") +
                (a.killPool?.length ? ` · Murder shortlist (${a.killPool.length})` : "") +
                (a.note?.trim() ? " · Note" : "") +
                "</span>" +
                (s.isSeriesAdmin || demo
                  ? btn("edit:" + i, "Manage", "", "Manage Episode " + a.id)
                  : "") +
                "</div>",
            )
            .join("") +
          (s.isSeriesAdmin || demo
            ? btn("edit:" + s.eps.length, "Add episode") +
              '<form id="schedule"><h3>Episode ' +
              (draft + 1) +
              "</h3>" +
              input(
                "date",
                "Air date",
                e?.date,
                'type="date" required ' + (lockedEp ? "readonly" : ""),
              ) +
              input(
                "lockTime",
                "Lock time (UK · GMT/BST-aware)",
                e ? millisToUkTime(lock(e)) : "20:00",
                'type="time" required ' + (lockedEp ? "readonly" : ""),
              ) +
              sel(
                "noBan",
                "Banishment pick",
                ["Open", "Closed"],
                e?.noBan ? "Closed" : "Open",
                true,
              ) +
              sel(
                "closed",
                "Murder pick",
                ["Open", "Closed"],
                e?.closed ? "Closed" : "Open",
                true,
              ) +
              (() => {
                const gone = new Set(
                  s.eps
                    .filter((x) => +x.id < (e ? +e.id : draft + 1) && s.rs[x.id])
                    .flatMap((x) => [...s.rs[x.id].ban, ...s.rs[x.id].kill, ...s.rs[x.id].departed]),
                );
                const poolCast = s.cast.filter((n) => !gone.has(n));
                const renderPool = (key: "banPool" | "killPool", title: string, chosen?: string[]) =>
                  `<details class="shortlistBox"${chosen?.length ? " open" : ""}><summary>${title}${chosen?.length ? ` (${chosen.length} selected)` : " · all surviving"}</summary><div class="twistChecks">${poolCast
                    .map(
                      (n: string) =>
                        `<label class="twistCheck"><input type="checkbox" name="${key}" value="${esc(n)}"${chosen?.includes(n) ? " checked" : ""}><span>${esc(n)}</span></label>`,
                    )
                    .join("")}</div></details>`;
                return (
                  renderPool("banPool", "Banishment shortlist (optional)", e?.banPool) +
                  renderPool("killPool", "Murder shortlist (optional)", e?.killPool)
                );
              })() +
              sel(
                "final",
                "Stage",
                ["Regular", "Final"],
                e?.final ? "Final" : "Regular",
                true,
              ) +
              `<label for="field-note">Commissioner’s note (optional · max 280 chars)<textarea id="field-note" name="note" maxlength="280" rows="2" placeholder="Optional house ruling or cliffhanger note">${esc(e?.note || "")}</textarea></label>` +
              submit("Save schedule") +
              "</form>"
            : ""),
      ) +
      (s.isSeriesAdmin || demo
        ? panel(
            `<h2>Chip refresh episodes</h2><p>Set up to 4 episodes where the 4 standard chips refresh globally (Poisoned Chalice and Safe Passage stay once per series).</p><p><small>${esc(roundRanges.join(" · "))}</small></p><form id="chipSettings">${input("chipRefreshEps", "Refresh episodes (comma-separated, e.g. 6 or 6, 10)", refreshEps.join(", "), 'placeholder="6" inputmode="numeric"')}${submit("Save chip refreshes")}</form>`,
          )
        : "");
  } else if (adminTab === "Results") {
    const watchedEps = s.eps.filter((a) => +a.id <= Math.max(s.seen, 1) || lock(a) <= now());
    const epPicker = watchedEps.length
      ? '<div class="chips">' +
        watchedEps
          .map((a) =>
            btn(
              "edit:" + (Number(a.id) - 1),
              "Ep " + a.id + (s.rs[a.id] ? " ✓" : ""),
              draft === Number(a.id) - 1 ? "active" : "",
            ),
          )
          .join("") +
        "</div>"
      : "";
    sectionBody =
      (!s.isSeriesAdmin && !demo
        ? panel(
            "<h2>Official results</h2><p>Official episode results are published centrally by the Series Administrator and flow into your league automatically.</p>",
          )
        : (demo
            ? ""
            : panel('<div id="monitor">' + monitorPanel() + "</div>")) +
          (e && (+e.id <= Math.max(s.seen, 1) || lock(e) <= now())
            ? panel(
                epPicker +
                  '<form id="result"><h2>Episode ' +
                  e.id +
                  " results</h2>" +
                  (() => {
                    const gone = new Set(
                      s.eps
                        .filter((x) => +x.id < +e.id && s.rs[x.id])
                        .flatMap((x) => [...s.rs[x.id].ban, ...s.rs[x.id].kill, ...s.rs[x.id].departed]),
                    );
                    const liveCast = s.cast.filter((n) => !gone.has(n));
                    const photoPicker = (
                      field: "ban" | "kill" | "original",
                      title: string,
                      subtitle: string,
                      pool: string[],
                      selected?: string[],
                    ) => {
                      const selList = selected || [];
                      return (
                        `<input type="hidden" name="${field}" value="${esc(selList.join(", "))}">` +
                        `<div class="origHead"><strong>${esc(title)}</strong><small data-pick-count="${field}">${selList.length ? esc(selList.join(", ")) : esc(subtitle)}</small></div>` +
                        `<div class="origGrid" role="group" aria-label="${esc(title)}">${pool
                          .map((n: string) => {
                            const photo = s.castPhotos?.[n];
                            const active = selList.includes(n);
                            return `<button type="button" class="castTile${active ? " active" : ""}${photo ? " hasPhoto" : ""}" data-pick-target="${field}" data-pick-name="${esc(n)}" aria-pressed="${active}">${photo ? `<img class="castPhoto" src="${esc(photo)}" alt="" width="64" height="64" loading="lazy" decoding="async">` : ""}<span>${esc(n)}</span></button>`;
                          })
                          .join("")}</div>`
                      );
                    };
                    return (
                      (!e.noBan
                        ? photoPicker("ban", "Banished", "None selected", liveCast, r?.ban)
                        : '<input type="hidden" name="ban" value="">') +
                      (!e.closed
                        ? photoPicker("kill", "Murdered", "None selected", liveCast, r?.kill)
                        : '<input type="hidden" name="kill" value="">') +
                      (e.id === "1"
                        ? photoPicker(
                            "original",
                            "Starting Traitors",
                            "Tap the Traitors (auto-excluded from future Murder picks)",
                            s.cast,
                            r?.original,
                          )
                        : "")
                    );
                  })() +
                  (e.id !== "1"
                    ? input("offer", "Recruitment or ultimatum offered", r?.offer) +
                      (!e.final ? input("shield", "Shield winner(s)", r?.shield) : "")
                    : "") +
                  '<details><summary>Other departures / returns (optional)</summary>' +
                  input("departed", "Other departures", r?.departed) +
                  input("returned", "Returned to the game (fake-out returns)", r?.returned) +
                  "</details>" +
                  '<fieldset class="twistChecks"><legend>Twists revealed this episode</legend><small>Tick each twist that happened tonight. Early removal and return settle the three-way Early removal pick; Yes/No twists score immediately for caught-up players and No settles at the Final.</small>' +
                  [
                    { key: "earlyExit", short: "Early removal occurred" },
                    { key: "earlyReturn", short: "Early-removed player returned" },
                    ...twistList.filter((t) => t.key !== "earlyRemoval"),
                  ]
                    .map((t) => {
                      const checked = !!r?.twists?.includes(t.key);
                      return (
                        '<label class="twistCheck"><input type="checkbox" name="twist" value="' +
                        t.key +
                        '"' +
                        (checked ? " checked" : "") +
                        "><span>" +
                        esc(t.short) +
                        "</span></label>"
                      );
                    })
                    .join("") +
                  "</fieldset>" +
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
                  '<button type="submit" class="primary" name="releaseVoteNow" value="1">Publish Ep ' +
                  esc(e.id) +
                  " results &amp; open Vote Now</button>" +
                  "</form>",
              )
            : panel(
                "<h2>Results</h2><p>Watch and unlock an episode first, or select an episode under Episodes to enter results.</p>",
              )));
  } else {
    sectionBody =
      (s.isSeriesAdmin || demo
        ? panel(
            '<h2>Series cast</h2><form id="cast"><label for="field-cast">Cast · paste names separated by commas or lines<textarea id="field-cast" required name="cast">' +
              esc(s.cast.join(", ")) +
              "</textarea></label>" +
              btn("loadOfficialCast", "Load Series 5 cast") +
              btn("wiki", "Fetch from Wikipedia") +
              submit("Confirm cast") +
              "</form>",
          )
        : "") +
      panel(
        "<h2>Recovery & invitations</h2>" +
          (recoveryLink
            ? '<div class="panel">Send privately to ' +
              esc(recoveryName) +
              " only. Expires in 30 minutes. The old PIN works until this link is used." +
              input("recovery", "One-use link", recoveryLink, "readonly") +
              btn("copyReset", "Copy private link") +
              "</div>"
            : "") +
          (demo
            ? ""
            : s.players
                .filter((i) => i !== s.id)
                .map(
                  (i) =>
                    '<div class="row line">' +
                    badge(i) +
                    btn(
                      "release:" + i,
                      "Generate PIN reset link",
                      "",
                      "Generate PIN reset link for " + cap(i),
                    ) +
                    "</div>",
                )
                .join("")) +
          '<div class="chips">' +
          (demo ? "" : btn("rotate", "Replace invite link")) +
          btn("backup", "Export league snapshot (JSON)", "quiet") +
          "</div>" +
          "<p><small>Snapshot exports only data currently loaded in this browser (not other players’ upcoming picks or other leagues). To fix a bad result, edit and re-publish it in Results. Scores recalculate live. Note: Series Administrator seats cannot be reset by league hosts.</small></p>",
      );
  }

  return (
    hero(
      s.isSeriesAdmin ? "Series Administrator · League Host" : "League Host",
      "Castle Keeper",
      true,
    ) +
    checklist +
    subNav +
    sectionBody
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
function fitTileBoard() {
  const board = app.querySelector<HTMLElement>(".trialTraitorTile");
  if (!board) return;
  const nav = app.querySelector<HTMLElement>("nav.primaryNav");
  const bottom = nav && getComputedStyle(nav).position === "fixed" ? nav.offsetHeight : 0;
  const top = board.getBoundingClientRect().top + scrollY;
  board.style.setProperty("--tile-inset", (top + bottom + 8) + "px");
  revealActiveGuess(board);
}
function revealActiveGuess(root: HTMLElement) {
  const active = root.querySelector<HTMLElement>("#puzzle");
  if (!active) return;
  const rows = active.parentElement!;
  const row = active.getBoundingClientRect(), box = rows.getBoundingClientRect();
  if (row.bottom > box.bottom) rows.scrollTop += row.bottom - box.bottom + 3;
  else if (row.top < box.top) rows.scrollTop -= box.top - row.top + 3;
}
window.addEventListener("resize", () => {
  syncNavIndicator();
  const nav = app.querySelector<HTMLElement>("nav.primaryNav");
  if (nav?.offsetHeight) document.documentElement.style.setProperty("--nav-h", nav.offsetHeight + "px");
  fitTileBoard();
});

function render() {
  syncAdminBell();
  // Retired practice results may still arrive from storage or other leagues.
  s.games = (s.games || []).filter(g =>
    ["TraitorTile", "Breakfast", "Spot", "ChestHunt"].includes(g.game));
  cached = undefined;
  const open = [...app.querySelectorAll("details[open] > summary")].map(
    (x) => x.textContent,
  );
  const here = page + (recap?.id || "");
  app.classList.toggle("still", here === lastPage);
  draw();
  document.body.classList.toggle("playingTrial",page === "Games" && !!rooms?.inRoom());
  app.querySelectorAll("details > summary").forEach((x) => {
    if (here === lastPage && open.includes(x.textContent))
      (x.parentElement as HTMLDetailsElement).open = true;
  });
  app.querySelectorAll("input, select, textarea").forEach((el) => {
    if (!el.hasAttribute("aria-invalid"))
      el.setAttribute("aria-invalid", "false");
  });
  const pNav = app.querySelector<HTMLElement>("nav.primaryNav");
  document.body.classList.toggle("has-primary-nav", !!pNav);
  if (pNav) {
    requestAnimationFrame(() => {
      const h = pNav.offsetHeight;
      if (h > 0)
        document.documentElement.style.setProperty("--nav-h", h + "px");
      fitTileBoard();
    });
  }
  if (page === "League" && !sealed()) wireChart();
  const shareDlg = document.getElementById(
    "shareDialog",
  ) as HTMLDialogElement | null;
  if (shareDlg) wireShareDialog(shareDlg);
  lastPage = here;
}
function draw() {
  // A background sync must not interrupt a running or paused reveal.
  if (recap && s.id && !playOnRecap && s.rs[recap.id] &&
      app.querySelector<HTMLElement>(".revealStage:not([hidden])")?.dataset.recap ===
        JSON.stringify([s.leagueId,s.id,recap.id])) return;
  stopReveal?.();
  stopReveal = undefined;
  if(page!=="Games"||!s.id||closedGames())rooms?.pauseRoom();
  if(s.id){
   trialEvent("Hub","visit");
   if(page==="Games"&&!rooms?.inRoom())trialEvent("Hub","hub");
  }
  app.classList.remove("cloak");
  if (isShareOpen()) cardFile = undefined;
  if (demo) lsSet("rehearsal", JSON.stringify(s));
  if (!s.id || justJoined || flow === "create1" || flow === "create2" || flow === "joinCode" || previewingInvite) {
    recap = undefined;
    signedOut = true;
    document.title =
      flow === "create1" || flow === "create2"
        ? "Create a league · Trust No One"
        : flow === "invite1" || flow === "invite2" || flow === "invite3"
          ? `${inviteInfo.leagueName || "Invitation"} · Trust No One`
          : "Trust No One · The Traitors UK Series 5 predictions";
    document.body.classList.toggle("inviteCinema", flow === "invite1");
    if (flow !== "invite1") document.body.classList.remove("inviteFullscreen");
    if (flow === "invite1" && app.querySelector("#castle iframe")) return;
    app.innerHTML = join();
    const castle = app.querySelector("#castle");
    if (castle) {
      const frame = document.createElement("iframe");
      frame.title = "Your invitation";
      frame.referrerPolicy = "no-referrer";
      Object.assign(frame, {
        castleInvite: {
          leagueId: inviteInfo.leagueId,
          leagueName: inviteInfo.leagueName,
          hostName: cap(inviteInfo.hostName || ""),
          playing() {
            if (frame.isConnected) document.body.classList.add("inviteFullscreen");
          },
          complete() {
            document.body.classList.remove("inviteFullscreen", "inviteCinema");
            if (frame.isConnected) void action("openGate");
          },
        },
      });
      const fallback = app.querySelector<HTMLElement>("#filmFallback");
      if (fallback) {
        const checkLoad = () => {
          if (!frame.isConnected) return;
          const body = frame.contentDocument?.body;
          fallback.hidden = !!body?.dataset.mode && !body.classList.contains("loading");
        };
        if ((navigator as any).connection?.saveData) fallback.hidden = false;
        setTimeout(checkLoad, 8000);
        frame.addEventListener("load", () => {
          const body = frame.contentDocument?.body;
          if (body) new MutationObserver(checkLoad).observe(body, {
            attributes: true, attributeFilter: ["class"],
          });
        });
      }
      frame.src = "./v2/invite.html";
      castle.append(frame);
    }
    return;
  }
  // Arrive at the top after joining or signing in
  if (signedOut) {
    signedOut = false;
    scrollTo(0, 0);
  }
  if (!prefetched && !(navigator as any).connection?.saveData) {
    prefetched = true;
    const warm = () => void loadRooms().catch(() => {});
    if (window.requestIdleCallback) window.requestIdleCallback(warm);
    else setTimeout(warm, 3000);
  }
  void monitor();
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
      (submitted, players) => {
        markSynced();
        const prevPlayers = new Set(s.players);
        const joined = players.filter((p) => !prevPlayers.has(p));
        if (players.toSorted().join() !== s.players.toSorted().join()) {
          if (s.admin && joined.length) {
            pushAdminEvent(
              joined.length === 1
                ? `${cap(joined[0])} joined ${s.leagueName || "the league"}.`
                : `${joined.length} new players joined ${s.leagueName || "the league"}.`,
            );
          }
          if (page === "Admin" && adminTab === "League" && !busy) run(refresh);
          return;
        }
        const newlySubmitted = players.filter(
          (i) => i !== s.id && submitted[i] && (s.submitted[i] || "") !== submitted[i],
        );
        if (s.admin && newlySubmitted.length) {
          const p = newlySubmitted[0];
          pushAdminEvent(`${cap(p)} submitted Episode ${submitted[p]} picks.`);
        }
        const changed = players.some(
          (i) => (s.submitted[i] || "") !== submitted[i],
        );
        s.submitted = submitted;
        if (changed && page === "Admin" && adminTab === "League") render();
      },
      () => markSynced(),
    );
  }
  for (const e of s.eps) if (lock(e) <= now()) clearDraft(e);
  if (recap) {
    document.title = `Episode ${recap.id} reveal · Trust No One`;
    app.innerHTML =
      `<div class="recapTopBar">${btn("recapLeague", "← Exit recap", "quiet")}</div>` +
      results(recap);
    if (playOnRecap && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      stopReveal = playReveal(app);
    playOnRecap = false;
    return;
  }
  if (sealed()) {
    editing = false;
    if (!canSubmitCatchUp(next())) catchUpMode = false;
    if (page !== "Games") page = "Picks";
  } else {
    catchUpMode = false;
  }
  const activeCatchUp = sealed() && catchUpMode && page === "Picks" && canSubmitCatchUp(next());
  document.title = `${page} · ${s.leagueName && s.leagueName !== "Trust No One" ? s.leagueName + " · " : ""}Trust No One`;
  const latestRecap = visible().filter((ep) => !!s.rs[ep.id]).pop();
  let tabs = sealed()
    ? ["Picks", "Games"]
    : [
        "Picks",
        "League",
        "Games",
        ...(demo ? [] : ["Invite"]),
        ...(s.admin ? ["Admin"] : latestRecap ? ["Recap"] : []),
      ];
  if (!tabs.includes(page)) page = "Picks";
  try { sessionStorage.setItem("tno:page", page); } catch {}
  if (page === "Games" && !rooms) {
    void loadRooms().then(() => render());
    return;
  }
  const completed = s.games.filter(
    (g) => g.id === s.id && g.date === day(now()),
  ).length;
  let body =
    page === "Games"
      ? closedGames()
        ? panel(
            "<h2>The trials have ended</h2><p>The final deadline has passed. No more game points can change the standings.</p>" +
              btn("Picks", "Back to the castle"),
          ) + gameRankings()
        : rooms!.games(
            day(now()),
            s.id,
            s.games,
            demo,
            cloud?.playerKey() || s.leagueId,
            now(),
            closedGames(),
            trialEvent,
          ) +
          (rooms!.inRoom()
            ? ""
            : gameRankings())
      : activeCatchUp
        ? picks(true)
        : sealed()
          ? seal()
        : page === "Picks"
          ? picks()
          : page === "League"
            ? league()
            : page === "Invite"
              ? invite()
              : admin() + dashboard() +
                panel(
                  "<details><summary>Activity on this device</summary>" +
                    ((() => {
                      try {
                        return (
                          JSON.parse(lsGet(activityKey(), "[]"))
                            .map((v: string) => "<p>" + esc(v) + "</p>")
                            .join("") || "<p>No recent updates.</p>"
                        );
                      } catch {
                        return "<p>No recent updates.</p>";
                      }
                    })()) +
                    "</details>",
                );
  const hasSavedEp1 = !!(s.ps["1"]?.[s.id] || s.submitted[s.id] || s.seen > 0);
  app.innerHTML =
    (demo && !(page === "Games" && rooms?.inRoom())
      ? '<div class="row"><small>Rehearsal · ' +
        new Date(now()).toISOString().slice(0, 16).replace("T", " ") +
        " UK</small>" +
        btn("advance", "Simulate next lock") +
        btn("clock", "Set time") +
        btn("reset", "Reset") +
        btn("exit", "Exit") +
        "</div>"
      : "") +
    `<nav class="primaryNav sliding" aria-label="Primary"><span class="navIndicator" aria-hidden="true"${prevNavIndicator ? ` style="transition:none;width:${prevNavIndicator.width}px;height:${prevNavIndicator.height}px;transform:translate3d(${prevNavIndicator.left}px,${prevNavIndicator.top}px,0)"` : ""}></span>` +
    tabs
      .map((t) => {
        const iconMap: Record<string, string> = {
          Picks:
            '<path d="M12 3c4.5 0 8 3.2 8 7.5 0 5-5 9-8 10.5C9 19.5 4 15.5 4 10.5 4 6.2 7.5 3 12 3z"/><circle cx="12" cy="10.5" r="2.2"/>',
          League:
            '<path d="M6 9H4a2 2 0 0 1 0-4h2M18 9h2a2 2 0 0 0 0-4h-2M6 4h12v5a6 6 0 0 1-12 0V4zM12 15v4M8.5 19h7"/>',
          Games:
            '<rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/>',
          Invite:
            '<rect x="3" y="5.5" width="18" height="13" rx="2"/><path d="M3.5 7l8.5 6 8.5-6"/>',
          Admin:
            '<circle cx="9" cy="12" r="4"/><path d="M13 12h8M18 12v3M21 12v2"/>',
          Recap: '<polygon points="6 4 20 12 6 20 6 4"/>',
        };
        const iconSvg = iconMap[t]
          ? `<svg class="navIcon" viewBox="0 0 24 24" aria-hidden="true">${iconMap[t]}</svg>`
          : "";
        return `<button type="button" data-act="${esc(t === "Recap" && latestRecap ? "replay:" + latestRecap.id : t)}" class="${page === t ? "active" : ""}"${page === t ? ' aria-current="page"' : ""}>${iconSvg}<span class="navLabel">${esc(t)}${t === "Games" && hasSavedEp1 && !closedGames() ? `<small class="navCount"> ${completed}/4</small>` : ""}</span></button>`;
      })
      .join("") +
    "</nav>" +
    (page === "Picks" && !sealed() && !s.avatars?.[s.id] && lsGet("tno_avatarPromptDismissed") !== "1"
      ? `<div class="avatarNudge" role="status"><span>Personalise your standings badge with a photo or emblem.</span><div class="avatarNudgeBtns">${btn("avatar", "Pick avatar", "quiet")}<button type="button" class="quiet" data-act="dismissAvatarPrompt" aria-label="Dismiss avatar prompt">×</button></div></div>`
      : "") +
    body +
    (page === "Picks" &&
    hasSavedEp1 &&
    !sealed() &&
    !closedGames()
      ? next()?.id === "1" && completed === 0
        ? '<aside class="trail trailReveal"><div><small>Episode 1 picks saved</small><br>While you wait for 8pm UK, enter today’s 4 Castle Trials and compete for Games Champion.</div>' +
          btn("puzzles", "Play Castle Trials →", "primary") +
          "</aside>"
        : `<aside class="trailGamesCard"><div class="eyebrow">Castle Games · ${scores()[s.id].daily} / 40 today</div><h3>${completed === 4 ? "All 4 Castle Trials complete" : "Play today’s Castle Trials"}</h3><p>${completed} of 4 trials complete · Compete for Games Champion while you wait for tonight’s episode.</p>` +
          btn("puzzles", completed === 4 ? "See today’s scores →" : "Play Castle Games →", "primary") +
          "</aside>"
      : "") +
    '<details class="accountDrawer"><summary><span>' +
    badge(s.id) +
    "</span><small>Account &amp; leagues</small></summary>" +
    (s.myLeagues.length > 1
      ? '<div class="chips">' +
        s.myLeagues
          .map((l) =>
            btn(
              "switchLeague:" + (l.leagueId || ""),
              l.leagueId === s.leagueId ? s.leagueName : l.name || "League",
              l.leagueId === s.leagueId ? "active" : "quiet",
            ),
          )
          .join("") +
        "</div>"
      : "") +
    '<div class="chips">' +
    btn("editAvatar", "Edit avatar", "quiet") +
    (!demo && cloud ? btn("flow:create1", "New league", "quiet") : "") +
    (!demo && getRecoveryCode(s.leagueId, s.id)
      ? btn("showRecovery", "Recovery code", "quiet")
      : "") +
    btn("logout", "Sign out", "quiet") +
    "</div></details>";
  syncNavIndicator();
  restoreForm();
  clockTick();
}
let prevNavIndicator: {
  left: number;
  top: number;
  width: number;
  height: number;
} | null = null;
function syncNavIndicator() {
  const nav = app.querySelector("nav.primaryNav") as HTMLElement | null;
  const active = nav?.querySelector("button.active") as HTMLElement | null;
  const ind = nav?.querySelector(".navIndicator") as HTMLElement | null;
  if (!nav || !active || !ind) {
    prevNavIndicator = null;
    return;
  }
  const target = {
    left: active.offsetLeft,
    top: active.offsetTop,
    width: active.offsetWidth,
    height: active.offsetHeight,
  };
  nav.classList.add("sliding");
  const prev = prevNavIndicator;
  const moved =
    prev &&
    (Math.abs(prev.left - target.left) > 1 ||
      Math.abs(prev.top - target.top) > 1 ||
      Math.abs(prev.width - target.width) > 1);
  if (moved) {
    ind.style.transition = "none";
    ind.style.width = prev.width + "px";
    ind.style.height = prev.height + "px";
    ind.style.transform = `translate3d(${prev.left}px, ${prev.top}px, 0)`;
    ind.getBoundingClientRect();
    requestAnimationFrame(() => {
      ind.style.transition = "";
      ind.style.width = target.width + "px";
      ind.style.height = target.height + "px";
      ind.style.transform = `translate3d(${target.left}px, ${target.top}px, 0)`;
    });
  } else {
    ind.style.transition = "none";
    ind.style.width = target.width + "px";
    ind.style.height = target.height + "px";
    ind.style.transform = `translate3d(${target.left}px, ${target.top}px, 0)`;
    requestAnimationFrame(() => {
      ind.style.transition = "";
    });
  }
  prevNavIndicator = target;
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) void monitor();
});
let pending = false,
  incoming: any[] | undefined;
function clockTick() {
  const reset = document.getElementById("midnight");
  if (reset) {
    const seconds = 86400 - (Math.floor(now() / 1000) % 86400);
    reset.textContent =
      Math.floor(seconds / 3600) +
      "h " +
      Math.floor((seconds % 3600) / 60) +
      "m";
  }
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
  const digits = el.querySelectorAll("b");
  if (seconds && digits.length === shown.length) {
    digits.forEach((b, i) => {
      const v = pad(shown[i][0]);
      if (b.textContent !== v) b.textContent = v;
    });
    return;
  }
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
function onGamesHistoryReady() {
  cached = undefined;
  if (
    !busy &&
    s.id &&
    !editing &&
    !isShareOpen() &&
    (page === "League" ||
      (page === "Games" &&
        !app.querySelector('#puzzle, [data-act="game:back"]')))
  ) {
    render();
  }
}
async function refresh() {
  lastErrorCtx = { action: "Load / refresh" };
  if (cloud) {
    try {
      if (!(await cloud.load(s, onGamesHistoryReady))) s = blank();
      else markSynced();
    } catch (err) {
      if (!s.id) await cloud.logout();
      throw err;
    }
  }
  render();
}
// The episode just opened, shown once before the next round of picks
let recap: Episode | undefined;
let playOnRecap = false;
let stopReveal: (() => void) | undefined;
async function unlock() {
  const opened = next();
  lastErrorCtx = { action: opened ? `Break Ep ${opened.id} seal` : "Break seal", ep: opened ? `${opened.id}` : undefined };
  toast("");
  sfx("reveal");
  if (cloud) await cloud.seen(s.id, s.seen + 1, s.leagueId);
  s.seen++;
  attempts = 0;
  editing = false;
  recap = opened;
  playOnRecap = true;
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
  shield: "Shield winner",
  original: "Starting Traitors",
  removed: "Traitors removed",
  side: "Winners",
  last: "Prize winners",
  departed: "Also left",
  returned: "Returned",
  earlyExit: "Early removal twist",
  earlyReturn: "Early exit returns",
  twists: "Twists revealed",
};
// Compare the same roster, changing only the episode.
function movement(e: Episode) {
  const prior = visible().filter((a) => Number(a.id) < Number(e.id));
  const rank = (list: Episode[]) => {
    const table = tally(s.players, list, s.ps, s.rs, s.games, day(now()), seatOrder(),
      { includeCatchUp: showCatchUp, approvals: s.approvals || {} });
    const totals = Object.values(table).map(row => row.total);
    const mine = table[s.id].total;
    return { place: 1 + totals.filter(n => n > mine).length, joint: totals.filter(n => n === mine).length > 1 };
  };
  const {place, joint} = rank([...prior, e]),
    change = rank(prior).place - place;
  const delta =
    change > 0 ? "Up " + change : change < 0 ? "Down " + -change : "No change";
  return (
    '<p class="movement">League position · ' + (joint ? "Joint " : "") + "#" +
    place +
    (prior.length ? " · " + delta : "") +
    "</p>"
  );
}
function bestPrediction(e: Episode) {
  const best = Object.entries(scores()).flatMap(([id, row]) => {
    const lines = row.lines.filter((l) => l.round === e.id);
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
function episodeBeats(e: Episode) {
  const pick = s.ps[e.id]?.[s.id];
  const table = scores();
  let saved = 0;
  if (pick?.personalShield && table[s.id].lines.some(l =>
    l.round === e.id && l.label === "Safe Passage did its job!")) {
    // Replay with just this protection removed so caps and attack order still apply.
    const picks = {...s.ps, [e.id]: {...s.ps[e.id], [s.id]: {...pick, personalShield:false}}};
    const exposed = tally(s.players, visible(), picks, s.rs, s.games, day(now()), seatOrder(),
      {includeCatchUp:showCatchUp, approvals:s.approvals || {}});
    saved = Math.max(0, (table[s.id].log[e.id] || 0) - (exposed[s.id].log[e.id] || 0));
  }
  return chipBeats(s.id, e.id, table, e.final || pick?.catchUp ? undefined : pick, saved);
}
function beatValue(b: Beat) {
  if (b.saved) return b.saved + (b.saved === 1 ? " point saved" : " points saved");
  return b.value ? (b.value > 0 ? "+" : "") + b.value + " pts" : "";
}
function revealIntro(e: Episode, summary: string, beats: Beat[]) {
  const wrapLines = (html: string) =>
    html
      .split(/<br\s*\/?>/i)
      .map((line) => line.trim())
      .filter(Boolean)
      .map(
        (line, idx) =>
          `<span class="revealLine" style="--line-i:${idx}">${line}</span>`,
      )
      .join("");
  const slide = (art: Beat["art"], title: string, detail: string, value = "") => {
    const lineCount = Math.max(1, detail.split(/<br\s*\/?>/i).filter(Boolean).length);
    const ms = Math.max(
      3400,
      lineCount * 380 + detail.replace(/<[^>]*>/g, "").length * 48 + 900,
    );
    return `<article hidden class="revealSlide scene-${art}" data-ms="${ms}">
      <div class="sceneArt"></div><div class="sceneFog" aria-hidden="true"></div><div class="sceneText"><div class="eyebrow">Episode ${esc(e.id)}</div>
      <h1>${esc(title)}</h1><div class="revealLines">${wrapLines(detail)}</div>${value ? `<strong class="revealValue" style="--line-i:${lineCount}">${value}</strong>` : ""}</div></article>`;
  };
  const pick = s.ps[e.id]?.[s.id];
  const hits = linesFor(s.id, e)
    .filter((l) => l.label === "Banishment" || l.label === "Murder")
    .map(
      (l) =>
        esc(l.label + " · " + (l.label === "Banishment" ? pick?.ban : pick?.kill)) +
        " <strong>+" +
        l.value +
        " pts</strong>",
    );
  return `<section hidden class="revealStage" data-recap="${esc(JSON.stringify([s.leagueId, s.id, e.id]))}" aria-label="Episode highlights">
    <button type="button" class="recapExitFloat" data-act="recapLeague">← Exit recap</button>
    <div aria-live="polite" aria-atomic="true">
    ${slide("castle", "The castle has spoken", summary)}
    ${hits.length ? slide("letter", "You called it", hits.join("<br>")) : ""}
    ${beats.map((b) => slide(b.art, b.title, esc(b.detail), beatValue(b))).join("")}
    </div><div class="beatProgress" aria-hidden="true"><span></span></div>
    <div class="beatControls"><button type="button" class="pauseBeat">Pause</button>
    <span class="beatPosition"></span><button type="button" class="advanceBeat primary">Next</button></div>
    <button type="button" class="skipBeats">Skip to results</button></section>`;
}
function results(e: Episode) {
  const r = s.rs[e.id];
  const lines = linesFor(s.id, e);
  const points = lines.reduce((sum, l) => sum + l.value, 0);
  const names = (v: string[]) => esc(v.join(", ")) || "Nobody";
  const epTwists = r ? [...new Set(r.twists || [])] : [];
  const summaryLines = r
    ? [
        !(e.noBan && !r.ban.length) && "Banished · <strong>" + names(r.ban) + "</strong>",
        !(e.closed && !r.kill.length) && "Murdered · <strong>" + names(r.kill) + "</strong>",
        r.departed.length && "Other departures · <strong>" + names(r.departed) + "</strong>",
        r.returned?.length && "Returned · <strong>" + names(r.returned) + "</strong>",
        r.offer.length && "Recruitment · <strong>" + names(r.offer) + "</strong>",
        r.shield?.length && "Shield · <strong>" + names(r.shield) + "</strong>",
        epTwists.length &&
          "Twists revealed · <strong>" +
            esc(epTwists.map(twistLabel).join(", ")) +
            "</strong>",
      ].filter(Boolean)
    : [];
  const beats = r ? episodeBeats(e) : [];
  const report = (
    (r ? "" : hero("Episode " + e.id, "Results to follow")) +
    commissionerNote(e) +
    (r
      ? panel(
          "<h2>" +
            (e.noBan && e.closed ? "What happened" : "Who left") +
            "</h2><p>" +
            (summaryLines.join("<br>") || "No departures tonight.") +
            "</p>",
        ) +
        panel(
          '<div class="personal"><h2>How you scored</h2>' +
            beats.map(b => `<p><strong>${esc(b.title)}</strong> · ${esc(b.detail)} ${beatValue(b)}</p>`).join("") +
            breakdown(lines) +
            "</div>",
        ) +
        bestPrediction(e) +
        panel(
          (e.noBan && e.closed
            ? ""
            : '<div class="ring" style="--n:' +
              s.cast.length +
              '">' +
              s.cast
                .map(
                  (c, i) =>
                    '<i style="--i:' +
                    i +
                    '" class="' +
                    ([...r.ban, ...r.kill, ...r.departed].includes(c) &&
                    !(r.returned || []).includes(c)
                      ? "gone"
                      : "") +
                    '"></i>',
                )
                .join("") +
              "</div>") +
            "<h2>" +
            (e.noBan && e.closed
              ? "What everyone called"
              : e.noBan
                ? "Who everyone predicted for murder"
                : "Who everyone suspected") +
            "</h2>" +
            s.players
              .map((i) => {
                const p = s.ps[e.id]?.[i];
                const cells: Array<{ l: string; v: string; cls?: string }> = [];
                if (p) {
                  if (e.noBan && e.closed) {
                    const orig = resolveOriginalTraitors(p, seatOrder()).names;
                    if (orig.length) {
                      const hits = r.original.length
                        ? orig.filter((n) => r.original.includes(n)).length
                        : 0;
                      cells.push({
                        l: "Starting Traitors",
                        v: orig.join(", ") + (hits > 0 ? ` (${hits} ✓)` : ""),
                        cls: r.original.length ? (hits > 0 ? " hit" : " miss") : "",
                      });
                    }
                    if (p.count) {
                      const ok = r.original.length && p.count === r.original.length;
                      cells.push({
                        l: "Starting Count",
                        v: `${p.count}${r.original.length ? (ok ? " ✓" : " ✗") : ""}`,
                        cls: r.original.length ? (ok ? " hit" : " miss") : "",
                      });
                    }
                    if (r.twists?.length) {
                      for (const tk of r.twists) {
                        const tw = twistList.find((t) => t.key === tk);
                        if (tw && p[tw.key]) {
                          const ok = p[tw.key] === "Yes";
                          cells.push({
                            l: tw.short,
                            v: `${p[tw.key]}${ok ? " ✓" : " ✗"}`,
                            cls: ok ? " hit" : " miss",
                          });
                        }
                      }
                    }
                    if (p.offer) cells.push({ l: "Recruitment", v: p.offer });
                    if (!cells.length) cells.push({ l: "Status", v: "Series picks locked" });
                  } else if (e.noBan) {
                    const ok = r.kill.includes(p.kill || "");
                    cells.push({
                      l: "Murdered",
                      v: (p.kill || "No pick") + (ok ? " ✓" : ""),
                      cls: p.kill ? (ok ? " hit" : " miss") : "",
                    });
                  } else {
                    const ok = r.ban.includes(p.ban || "");
                    cells.push({
                      l: "Banished",
                      v: (p.ban || "No pick") + (ok ? " ✓" : ""),
                      cls: p.ban ? (ok ? " hit" : " miss") : "",
                    });
                  }
                } else {
                  cells.push({ l: "Pick", v: "No pick" });
                }
                return (
                  '<div class="calledRow"><div class="calledName">' +
                  badge(i) +
                  '</div><div class="reviewSummaryGrid resGrid">' +
                  cells
                    .map(
                      (c) =>
                        `<div class="revCell"><span class="revLbl">${esc(c.l)}</span><strong class="revVal resValSm${c.cls || ""}">${esc(c.v)}</strong></div>`,
                    )
                    .join("") +
                  "</div></div>"
                );
              })
              .join(""),
        )
      : panel(
          "<h2>Results pending</h2><p>Scores will appear automatically once the game admin publishes Episode " +
            e.id +
            "’s official results. " +
            (next() && !sealed()
              ? "You can make the next picks now. Avoid anyone who left."
              : "") +
            "</p>" +
            (s.isSeriesAdmin && !sealed()
              ? btn(
                  "reviewEpisode:" + e.id,
                  "Review and publish results",
                  "primary",
                )
              : ""),
        )) +
    (!sealed() && next()
      ? "<p>Episode " + next().id + " locks " + time(next()) + "</p>"
      : "") +
    btn(
      "recapDone",
      sealed()
        ? "Open the next episode"
        : s.eps[s.seen]
          ? s.ps[next().id]?.[s.id]
            ? "View my saved picks"
            : getDraft(next())
              ? "Continue my draft"
              : "Make your next picks"
          : "See the league",
      "primary",
    )
  );
  if (!r) return report;
  return revealIntro(e, summaryLines.join("<br>") || "No departures tonight.", beats) +
    `<div class="revealReport" tabindex="-1"><section class="scoreHero">
      <button type="button" class="recapExitFloat" data-act="recapLeague">← Exit recap</button>
      <div class="eyebrow">Episode ${esc(e.id)} · Your score</div>
      <h1><span data-total="${points}">${points}</span> pts</h1>
      ${movement(e)}
      ${!sealed() ? btn("recapLeague","See the league","primary") : ""}
      ${sealed() || next() ? btn("recapDone",sealed() ? "Open the next episode" : "Back to picks") : ""}
    </section>${report}</div>`;
}
function simulate() {
  let e = s.eps[aired()];
  if (!e || sealed()) throw Error("Catch up first, or reset after the final.");
  let cast = remaining(),
    ps = (s.ps[e.id] ??= {});
  const seat = (i: number) => s.cast[i % s.cast.length] || "";
  const original = [seat(4), seat(6), seat(10)];
  const pickAt = (n: number) => cast[n % cast.length] || "";
  for (let [j, i] of s.players.entries())
    if (i !== s.id)
      ps[i] = {
        ...empty(),
        ban: e.noBan ? "" : pickAt(j),
        kill: e.closed ? "" : pickAt(j + 2),
        original: original,
        count: 3,
        removed: j % 2 ? 2 : 3,
        side: j % 2 ? "Faithful" : "Traitors",
        stake: e.final ? 10 : 0,
        last: e.final ? [seat(0), seat(7)] : [],
        earlyRemoval: e.id === "1" ? (j % 2 ? "Returns" : "None") : "",
        secretPair: e.id === "1" ? (j % 2 ? "No" : "Yes") : "",
        plainSight: e.id === "1" ? "Yes" : "",
        anyRecruit: e.id === "1" ? (j % 2 ? "Yes" : "No") : "",
        shieldBlock: e.id === "1" ? "Yes" : "",
        secretTraitor: e.id === "1" ? (j % 2 ? "Yes" : "No") : "",
      };
  s.clock = lock(e) + 3600000;
  today = day(now());
  const baseRes: Result = {
    ban: [],
    kill: [],
    offer: [],
    departed: [],
    returned: [],
    original: [],
    removed: 0,
    side: "",
    last: [],
    twists: [],
  };
  if (e.id === "1") {
    s.rs["1"] = {
      ...baseRes,
      departed: [seat(0)],
      twists: ["earlyExit", "secretTraitor"],
    };
  } else if (e.id === "2") {
    s.rs["2"] = { ...baseRes, ban: [seat(1)], kill: [seat(2)] };
  } else if (e.id === "3") {
    s.rs["3"] = {
      ...baseRes,
      ban: [seat(3)],
      offer: [seat(4)],
      twists: ["plainSight", "anyRecruit"],
    };
  } else if (e.id === "4") {
    s.rs["4"] = {
      ...baseRes,
      returned: [seat(0)],
      ban: [seat(5)],
      twists: ["earlyReturn", "shieldBlock"],
    };
    if (s.rs["1"]) s.rs["1"].original = original;
  } else if (e.final) {
    s.rs[e.id] = {
      ...baseRes,
      ban: original.slice(0, 2),
      removed: 2,
      side: "Faithful",
      last: [seat(0), seat(7)],
    };
  } else {
    s.rs[e.id] = {
      ...baseRes,
      ban: e.noBan ? [] : cast.slice(0, 1),
      kill: e.closed ? [] : cast.slice(1, 2),
    };
  }
  if (e.closed) s.rs[e.id].kill = [];
  if (e.noBan) s.rs[e.id].ban = [];
  toast("");
  page = "Picks";
  render();
}
async function action(a: string) {
  let [cmd, v] = a.split(":");
  if(cmd==="trialReport")return loadReport();
  if (cmd === "period" && Object.hasOwn(gamePeriods,v)) {
    gamePeriod = v as keyof typeof gamePeriods;
    document.getElementById("gameRanks")!.outerHTML = gameRankings();
    document.querySelector<HTMLButtonElement>(".gamePeriods [aria-pressed=true]")?.focus({preventScroll:true});
    return;
  }
  if (cmd === "openCatchUp") {
    if (!canSubmitCatchUp(next())) return render();
    catchUpMode = true;
    page = "Picks";
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "cancelCatchUp") {
    catchUpMode = false;
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "catchUpView") {
    showCatchUp = v === "all";
    render();
    return;
  }
  if (cmd === "toggleHonour" && s.admin) {
    const nextVal = !s.honourCatchUp;
    if (cloud) await cloud.setHonourCatchUp(nextVal, s.leagueId);
    s.honourCatchUp = nextVal;
    toast(
      nextVal
        ? "Catch-up honour system enabled."
        : "Catch-up honour system disabled.",
    );
    render();
    return;
  }
  if (cmd === "toggleApprove" && s.admin) {
    const [epId, pid] = (v || "").split("|");
    if (!epId || !pid) return;
    const nextVal = !isCatchUpApproved(epId, pid);
    if (cloud) await cloud.setCatchUpApproval(epId, pid, nextVal, s.leagueId);
    s.approvals ??= {};
    if (nextVal) (s.approvals[epId] ??= {})[pid] = true;
    else delete s.approvals[epId]?.[pid];
    toast(
      nextVal
        ? `Approved ${cap(pid)}’s Episode ${epId} catch-up pick.`
        : `Revoked approval for ${cap(pid)}’s Episode ${epId} catch-up pick.`,
    );
    render();
    return;
  }
  if (cmd === "editPicks" || cmd === "discardDraft") {
    const e = next();
    if (!e || sealed()) return render();
    if (cmd === "discardDraft") {
      if (
        getDraft(e) &&
        !(await ask(
          "Discard these local changes? Submitted picks will stay as they are.",
        ))
      )
        return;
      clearDraft(e);
      editing = false;
    } else editKey = draftKey(e);
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "chartMode") {
    chartMode = v === "rank" ? "rank" : "points";
    render();
    return;
  }
  if (cmd === "card") return preview(v);
  if (cmd === "closeCard") {
    const dlg = document.getElementById(
      "shareDialog",
    ) as HTMLDialogElement | null;
    if (dlg) {
      if (typeof dlg.close === "function" && dlg.open) dlg.close();
      else dlg.removeAttribute("open");
    }
    cardFile = undefined;
    return;
  }
  if (
    cmd === "copyCard" &&
    cardFile &&
    !sealed() &&
    page === "League"
  ) {
    try {
      if (
        typeof ClipboardItem !== "undefined" &&
        navigator.clipboard?.write
      ) {
        await navigator.clipboard.write([
          new ClipboardItem({ "image/png": cardFile }),
        ]);
        toast("PNG copied to clipboard");
        return;
      }
    } catch {}
    download(cardFile);
    toast("Clipboard copy unavailable. Image saved instead.");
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
  if (cmd === "backup") {
    const file = new File(
      [JSON.stringify(s, null, 2)],
      "trust-no-one-snapshot-" + day(now()) + ".json",
      { type: "application/json" },
    );
    download(file);
    return toast("League snapshot saved");
  }
  if (cmd === "dismissEpWelcome" && v) {
    lsSet(epWelcomeKey(v), "1");
    const el = document.querySelector<HTMLElement>(".epWelcome");
    if (el) {
      el.style.maxHeight = el.scrollHeight + "px";
      requestAnimationFrame(() => el.classList.add("dismissing"));
      window.setTimeout(() => el.remove(), 290);
    }
    return;
  }
  if (cmd === "retryLoad") {
    loadError = false;
    return start();
  }
  if (cmd === "dismissIntro") {
    lsSet(guideKey(), "1");
    const strip = document.querySelector<HTMLElement>(".introStrip");
    if (strip) {
      strip.style.maxHeight = strip.offsetHeight + "px";
      void strip.offsetHeight;
      strip.classList.add("is-dismissing");
      window.setTimeout(() => strip.remove(), 260);
    }
    return;
  }
  if (cmd === "remind") {
    const e = s.eps.find((a) => lock(a) > now());
    const name = s.leagueName || "Trust No One";
    const link = s.code ? url() : location.origin + location.pathname;
    const text = e
      ? `🗡️ ${name}: Episode ${e.id} picks lock ${fmtShareLock(lock(e))}.\n${link}`
      : `🗡️ ${name}: check the latest standings and daily games.\n${link}`;
    const waiting = e
      ? s.players.filter((i) => s.submitted[i] !== e.id && !s.ps[e.id]?.[i])
      : [];
    if (e && !waiting.length) return toast("Everyone has submitted.");
    await navigator.clipboard.writeText(
      (waiting.length ? waiting.map(cap).join(", ") + " · " : "") + text,
    );
    return toast("Reminder copied");
  }
  if (cmd === "flow") {
    const next = v as FlowStep;
    const rank: Record<FlowStep, number> = {
      home: 0,
      joinCode: 1,
      create1: 1,
      invite1: 1,
      create2: 2,
      invite2: 2,
      create3: 3,
      invite3: 3,
      invite4: 4,
    };
    const dir: "forward" | "backward" | undefined =
      next === flow
        ? undefined
        : rank[next] < rank[flow]
          ? "backward"
          : "forward";
    navigateFlow(
      () => {
        flow = next;
        if (next === "home") {
          signInMode = false;
          selfRecoverMode = false;
        }
      },
      dir,
    );
    return;
  }
  if (cmd === "returnLeague") {
    navigateFlow(() => {
      signInMode = true;
      selfRecoverMode = false;
      flow = code ? "invite3" : "joinCode";
    }, "forward");
    return;
  }
  if (cmd === "signInDirect") {
    navigateFlow(() => {
      signInMode = true;
      selfRecoverMode = false;
      flow = "invite3";
    }, "forward");
    return;
  }
  if (cmd === "toggleSignIn") {
    signInMode = !signInMode;
    selfRecoverMode = false;
    entry = "";
    render();
    return;
  }
  if (cmd === "toggleSelfRecover") {
    selfRecoverMode = !selfRecoverMode;
    render();
    return;
  }
  if (cmd === "later") {
    app.querySelector("details.trialInvite")?.removeAttribute("open");
    return;
  }
  if (cmd === "explore") {
    await loadRooms();
    justJoined = null;
    cmd = "Games";
  }
  if (cmd === "enterGame") {
    justJoined = null;
    page = next() ? "Picks" : "League";
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "recoveryCard" && justJoined)
    return saveCard(
      "Private recovery code",
      [
        justJoined.leagueName,
        justJoined.name,
        justJoined.recoveryCode,
        "Keep this private. Never share it.",
      ],
      "private-recovery",
    );
  if (cmd === "copyRecovery") {
    await navigator.clipboard.writeText(v);
    return toast("Recovery code copied");
  }
  if (cmd === "editAvatar") {
    openAvatarDialog();
    return;
  }
  if (cmd === "showRecovery") {
    const saved = getRecoveryCode(s.leagueId, s.id);
    if (!saved) return toast("No recovery code saved on this device.");
    const d = document.createElement("dialog");
    d.className = "decision";
    d.setAttribute("aria-label", "Your recovery code");
    d.innerHTML =
      '<h2>Your recovery code</h2><p>Keep this private. Use it to recover your seat if you forget your PIN.</p><p><code class="recoveryCode"></code></p><div class="stack"><button type="button" class="primary">Copy code</button><form method="dialog"><button value="close" class="quiet" autofocus>Close</button></form></div>';
    d.querySelector("code")!.textContent = saved;
    const copyBtn = d.querySelector<HTMLButtonElement>("button.primary")!;
    copyBtn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(saved);
        copyBtn.textContent = "Copied ✓";
      } catch {
        toast("Select and copy the code shown.");
      }
    };
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
    return;
  }
  if (cmd === "adminTab") {
    adminTab = v as typeof adminTab;
    render();
    return;
  }
  if (cmd === "switchLeague" && cloud) {
    if (await cloud.switchLeague(v)) {
      editKey = "";
      editing = false;
      incoming = undefined;
      attempts = 0;
      page = "Picks";
      await refresh();
      toast("Switched to " + s.leagueName);
    }
    return;
  }
  if (cmd === "previewInvite") {
    previewingInvite = true;
    inviteInfo = {
      leagueId: s.leagueId,
      leagueName: s.leagueName || "Trust No One",
      hostName: s.hostName || s.id,
      playerCount: s.players.length,
    };
    code = s.code || "preview";
    flow = "invite1";
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "exitPreview") {
    document.body.classList.remove("inviteFullscreen", "inviteCinema");
    previewingInvite = false;
    flow = "home";
    page = "Invite";
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "openGate") {
    flow = "invite2";
    render();
    scrollTo(0, 0);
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
  if (cmd === "rules" || cmd === "help") return void openGuide(cmd === "rules");
  if (cmd === "catchup") {
    if (!(await ask("Reveal every result so far?"))) return;
    while (sealed()) {
      if (cloud) await cloud.seen(s.id, s.seen + 1, s.leagueId);
      s.seen++;
    }
    attempts = 0;
    editing = false;
    recap = undefined;
    page = next() ? "Picks" : "League";
    await refresh();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "replay" && !sealed()) {
    const episode = visible().find((a) => a.id === v);
    if (!episode || !s.rs[v]) return;
    recap = episode;
    playOnRecap = true;
    render();
    scrollTo(0, 0);
    return;
  }
  if (
    (cmd === "reviewEpisode" || cmd === "reviewDates") &&
    s.isSeriesAdmin &&
    !sealed()
  ) {
    recap = undefined;
    draft =
      cmd === "reviewDates"
        ? s.eps.length
        : Math.max(
            0,
            visible().findIndex((a) => a.id === v),
          );
    adminTab = cmd === "reviewDates" ? "Episodes" : "Results";
    page = "Admin";
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "checkRound") {
    const f = app.querySelector<HTMLFormElement>("#picks");
    if (f && editing) remember(f);
    const checkBtn = app.querySelector<HTMLButtonElement>('[data-act="checkRound"]');
    if (checkBtn) {
      checkBtn.disabled = true;
      checkBtn.classList.add("isChecking");
      checkBtn.innerHTML = '<span class="btnSpin" aria-hidden="true"></span>Checking…';
    }
    const prevResults = Object.keys(s.rs).length;
    const prevEps = JSON.stringify(s.eps);
    const startedAt = Date.now();
    pending = false;
    try {
      await refresh();
    } catch (err) {
      pending = true;
      throw err;
    }
    const elapsed = Date.now() - startedAt;
    if (elapsed < 480) await new Promise((r) => setTimeout(r, 480 - elapsed));
    const changed =
      Object.keys(s.rs).length !== prevResults ||
      JSON.stringify(s.eps) !== prevEps;
    if (changed) {
      scrollTo(0, 0);
      toast("New results published!");
    } else {
      toast("No new results yet.");
    }
    return;
  }
  if (cmd === "recapLeague" && !sealed()) {
    recap = undefined;
    page = "League";
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "recapDone") {
    recap = undefined;
    page =
      !sealed() &&
      !next() &&
      visible().some((a) => a.final && !!s.rs[a.id])
        ? "League"
        : "Picks";
    render();
    scrollTo(0, 0);
    return;
  }
  if (cmd === "logout") {
    try { localStorage.removeItem("tno:bootCache"); } catch {}
    recap = undefined;
    cloud?.observe(
      blank(),
      () => {},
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
  if (cmd === "dismissAvatarPrompt") {
    lsSet("tno_avatarPromptDismissed", "1");
    document.querySelector(".avatarNudge")?.remove();
    return;
  }
  if (cmd === "toggleAwards") {
    const cur = lsGet("tno_showAwards") === "1";
    lsSet("tno_showAwards", cur ? "0" : "1");
    toast(cur ? "Award holders hidden in Week 1" : "Award holders enabled");
    render();
    return;
  }
  if (cmd === "monitor") {
    const btnEl = app.querySelector<HTMLButtonElement>('[data-act="monitor"]');
    if (btnEl) {
      btnEl.disabled = true;
      btnEl.innerHTML = '<span class="btnSpin" aria-hidden="true"></span>Checking…';
    }
    const t0 = Date.now();
    await monitor(true);
    const dt = Date.now() - t0;
    if (dt < 480) await new Promise((r) => setTimeout(r, 480 - dt));
    return;
  }
  if (cmd === "applyShortlist" && (s.isSeriesAdmin || demo) && feed) {
    const idx = +v - 1;
    const ep = s.eps[idx];
    const sl = ep ? readShortlist(feed, ep.id, s.cast) : null;
    if (!ep || !sl) return;
    const updated: Episode = {
      ...ep,
      ...(sl.ban.length ? { banPool: sl.ban } : {}),
      ...(sl.kill.length ? { killPool: sl.kill } : {}),
    };
    if (cloud) await cloud.schedule(updated);
    s.eps[idx] = updated;
    record("Applied shortlist for episode " + ep.id);
    toast("Shortlist applied for Ep " + ep.id);
    render();
    return;
  }
  if (
    (cmd === "propose" || cmd === "proposal") &&
    s.isSeriesAdmin &&
    feed &&
    !sealed()
  ) {
    if (cmd === "propose") {
      const d = proposals(feed, s.eps, now()).find(
        (x) => x.id === v && x.available,
      );
      if (!d) return;
      draft = +v - 1;
      adminTab = "Episodes";
      render();
      const date = app.querySelector<HTMLInputElement>(
        "#schedule [name=date]",
      )!;
      date.value = d.date;
      const stage = app.querySelector<HTMLSelectElement>(
        "#schedule [name=final]",
      );
      if (stage && d.final) stage.value = "Final";
      date.scrollIntoView({ block: "center" });
      toast("Draft date only. Check the stage and save to confirm.");
    } else {
      const data = readDraft(feed, v, s.seen, s.cast);
      if (!data || s.rs[v]) return;
      draft = +v - 1;
      adminTab = "Results";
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
  if (cmd === "loadOfficialCast") {
    const field = document.querySelector<HTMLTextAreaElement>("#field-cast");
    if (field) {
      field.value = OFFICIAL_CAST_NAMES.join(", ");
      field.focus();
    }
    toast("Loaded 23 Series 5 contestants. Click Confirm cast to publish.");
    return;
  }
  if (cmd === "wiki" || cmd === "wikiResults")
    return wiki(cmd === "wikiResults");
  if (cmd === "seed") {
    await Promise.all(seed.map((e) => cloud!.schedule(e)));
    return refresh();
  }
  if (cmd === "saveInvite") {
    try {
      await saveInvitation(s.leagueName, cap(s.id));
    } catch {
      toast("Couldn’t save the invitation. Try again or copy the invite link.");
    }
    return;
  }
  if (cmd === "copy" || cmd === "share") {
    if (cmd === "share" && navigator.share) {
      try {
        await navigator.share({ text: message() + "\n" + url() });
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }
    if (cmd === "copy") {
      await navigator.clipboard.writeText(url());
      return toast("Invite link copied");
    }
    await navigator.clipboard.writeText(message() + "\n" + url());
    return toast("Invitation copied");
  }
  if (cmd === "shareCreate") {
    if (navigator.share) {
      try {
        await navigator.share({ text: createMessage() + "\n" + createUrl() });
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    }
    await navigator.clipboard.writeText(createMessage() + "\n" + createUrl());
    return toast("Host link copied");
  }
  if (cmd === "copyReset") {
    await navigator.clipboard.writeText(recoveryLink);
    return toast("Private link copied");
  }
  if (cmd === "release" && cloud) {
    if (
      !(await ask(
        "Generate a private reset link for " +
          v +
          "? This cancels their previous reset link.",
      ))
    )
      return;
    recoveryLink = await cloud.recovery(s.code, v, s.leagueId);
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
      !(await ask(
        cmd === "rotate"
          ? "Invalidate the old invite link (and any pending reset links) for everyone?"
          : cmd + " " + v + "?",
      ))
    )
      return;
    if (cmd === "rotate")
      await cloud!.rotate(
        s.code,
        crypto.randomUUID(),
        s.leagueId,
        s.leagueName,
        s.hostName,
      );
    else if (cloud) await cloud.removePlayer(s.code, v, s.leagueId);
    else if (cmd === "remove") s.players = s.players.filter((i) => i !== v);
    await refresh();
    localStorage.invite = s.code;
    return;
  }
  if (cmd === "dailyShare" || cmd === "dailyCard") {
    trialEvent("Hub","share");
    const date = day(now());
    if (cmd === "dailyCard")
      return rooms!.shareDailyCard(s.games, s.id, date);
    const text = rooms!.dailyText(s.games, s.id, date);
    if (navigator.share)
      try {
        await navigator.share({ title: "Daily Castle Trials", text });
        return;
      } catch (err: any) {
        if (err.name === "AbortError") return;
      }
    await navigator.clipboard.writeText(text);
    toast("Spoiler-free results copied");
    return;
  }
  if (cmd === "puzzles" || cmd === "Games") {
    await loadRooms();
    const syncKey = JSON.stringify([
      cloud?.playerKey(),
      s.leagueId,
      day(now()),
      s.myLeagues.map((l) => l.leagueId),
    ]);
    if (
      cloud &&
      !closedGames() &&
      s.myLeagues.length > 1 &&
      !syncedGames.has(syncKey)
    ) {
      const copies = await cloud
        .copyToday(s, day(now()))
        .then((rows) => {
          syncedGames.add(syncKey);
          return rows;
        })
        .catch(() => {
          toast("Couldn’t sync other leagues. Reopen Games to retry.");
          return [];
        });
      for (const row of copies)
        if (
          !s.games.some(
            (g) => g.id === s.id && g.game === row.game && g.date === row.date,
          )
        )
          s.games.push(row);
    }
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
  const { play, roomTutorial } = await loadRooms();
  let finished = false;
  if (v.startsWith("key") || v === "erase") {
    await play(v, async () => {});
    return;
  }

  await play(v, async (game, date, points) => {
    let row = { game, date, points, id: s.id };
    if (day(now()) !== date)
      throw Error("A new day has started. Reopen Games.");
    if (closedGames())
      throw Error("Competitive games have ended for this series.");
    finished = true;
    if (cloud) {
      await cloud.saveGameScore(date, s.id, game, row, s.leagueId);
      if (!(await cloud.shareResult(s, row)))
        toast("Saved here. Another league couldn’t sync.");
    }
    s.games = s.games.filter(
      (g) => g.id !== s.id || g.game !== game || g.date !== date,
    );
    s.games.push(row);
  }, cloud && !demo && !closedGames() ? (game, date) =>
    cloud!.recordStart(date, s.id, game, s.leagueId) : undefined);
  // Leave the live board mounted during help, including an unsubmitted word.
  if (v !== "help") render();
  const tutorial = roomTutorial();
  if (tutorial) showTutorial(tutorial.game, tutorial.action, tutorial.finish);
  if (finished) {
    scrollTo(0, 0);
    app.querySelector<HTMLElement>(".finish")?.focus({preventScroll:true});
  } else if (v.startsWith("chest")) {
    app.querySelector<HTMLButtonElement>(`[data-act="game:${v}"]`)?.focus({preventScroll:true});
  }
  if (v === "submit" && !matchMedia("(pointer: coarse)").matches)
    app
      .querySelector<HTMLInputElement>("[name=word]")
      ?.focus({ preventScroll: true });
  if (
    ["TraitorTile", "Breakfast", "Spot", "ChestHunt", "back"].includes(
      v,
    )
  )
    scrollTo(0, 0);
}
async function form(f: HTMLFormElement) {
  let d = Object.fromEntries(new FormData(f)) as Record<string, string>;
  if (f.getAttribute("id") === "createStep1") {
    const name = (d.leagueName || "").trim();
    if (!name) throw Error("Enter a name for your league.");
    newLeagueName = name.slice(0, 60);
    flow = "create2";
    render();
    scrollTo(0, 0);
    return;
  }
  if (f.getAttribute("id") === "createStep2") {
    let i = d.id.toLowerCase();
    if (!/^[a-z0-9_-]{1,20}$/.test(i) || i in Object.prototype)
      throw Error(
        "Use a different name with letters, numbers, dash or underscore.",
      );
    if (!cloud?.signedIn() && !/^[0-9]{4,6}$/.test(d.pin))
      throw Error("Use 4 to 6 digits.");
    await withFormProgress(f, "Creating league…", async (setStatus) => {
      const res = await cloud!.createLeague(newLeagueName, i, d.pin || "");
      code = res.code;
      localStorage.invite = res.code;
      saveRecoveryCode(res.leagueId, i, res.recoveryCode);
      history.replaceState(null, "", location.pathname);
      justJoined = {
        name: i,
        leagueName: newLeagueName,
        recoveryCode: res.recoveryCode,
        isHost: true,
      };
      flow = "create3";
      setStatus("Opening your league…");
      await refresh();
    });
    return;
  }
  if (f.getAttribute("id") === "enterCode") {
    const raw = (d.code || "").trim();
    const extracted = raw.includes("#")
      ? raw.split("#").pop()!.split(".")[0]
      : raw.split(".")[0];
    if (!/^[\w-]{12,100}$/.test(extracted))
      throw Error("That doesn’t look like a valid invitation link or code.");
    const meta = await withFormProgress(f, "Checking invite…", () =>
      loadInvite(extracted),
    );
    code = extracted;
    inviteInfo = {
      leagueId: meta.leagueId,
      leagueName: meta.leagueName,
      hostName: meta.hostName,
      playerCount: meta.playerCount,
    };
    directory = meta.names;
    localStorage.invite = code;
    flow = signInMode ? "invite3" : "invite1";
    render();
    scrollTo(0, 0);
    return;
  }
  if (f.getAttribute("id") === "join") {
    let i = d.id.toLowerCase();
    if (!/^[a-z0-9_-]{1,20}$/.test(i) || i in Object.prototype)
      throw Error(
        "Use a different name with letters, numbers, dash or underscore.",
      );
    if (!demo && !recovering && !selfRecoverMode) {
      if (!signInMode && !entry && directory[i]?.login) {
        entry = i;
        signInMode = true;
        render();
        return toast("That name is taken. Sign in or choose another name.");
      }
      if (signInMode && !directory[i])
        throw Error("Choose your name from the list.");
    }
    const attachRecovery =
      selfRecoverMode &&
      cloud?.signedIn() &&
      (s.leagueId || "") !== inviteInfo.leagueId;
    if (
      !demo &&
      !attachRecovery &&
      (directory[i]?.login ||
        !cloud?.signedIn() ||
        recovering ||
        selfRecoverMode) &&
      !/^[0-9]{4,6}$/.test(d.pin)
    )
      throw Error("Use 4 to 6 digits.");
    if (demo) {
      if (!s.players.includes(i)) s.players.push(i);
      if (aired()) s.late.push(i);
      s.id = i;
      await refresh();
    } else {
      const isNew = !directory[i] && !recovering && !selfRecoverMode;
      const loadingLabel = recovering || selfRecoverMode
        ? "Resetting PIN…"
        : directory[i]?.login
          ? "Signing in…"
          : "Joining league…";
      await withFormProgress(f, loadingLabel, async (setStatus) => {
        const res = await cloud!.login(
          i,
          d.pin || "",
          code,
          directory[i],
          recovering ? resetSecret : "",
          inviteInfo.leagueId,
          selfRecoverMode ? d.recoveryCode : "",
          inviteInfo.leagueName,
        );
        if (res.recoveryCode)
          saveRecoveryCode(inviteInfo.leagueId, i, res.recoveryCode);
        recovering = false;
        selfRecoverMode = false;
        signInMode = false;
        entry = "";
        history.replaceState(null, "", location.pathname);
        localStorage.invite = code;
        if (isNew || res.recoveryCode) {
          justJoined = {
            name: i,
            leagueName: inviteInfo.leagueName || "Trust No One",
            recoveryCode: res.recoveryCode || "",
            isHost: false,
          };
          flow = "invite4";
        }
        setStatus("Opening your league…");
        await refresh();
      });
    }
    return;
  }
  if (f.getAttribute("id") === "puzzle") return gameAction("submit");
  if (f.getAttribute("id") === "unlock") {
    let r = s.rs[next().id];
    const guess = d.left.trim().toLowerCase();
    if (
      r
        ? [...r.ban, ...r.kill, ...r.departed].some((x) => {
            const full = x.trim().toLowerCase();
            return full === guess || full.split(/\s+/)[0] === guess;
          })
        : await cloud!.check(next().id, d.left)
    )
      return unlock();
    attempts++;
    toast("That name didn’t match.");
    return render();
  }
  if (f.getAttribute("id") === "picks") {
    let e = next();
    const isCatchUp = sealed() && catchUpMode && canSubmitCatchUp(e);
    if (!e || e.id !== f.dataset.episode || (sealed() && !isCatchUp))
      throw Error("The deadline has passed.");
    if (pending && cloud) {
      const fingerprint = () =>
        JSON.stringify([
          s.id,
          s.leagueId,
          s.seen,
          next()?.id,
          next()?.noBan,
          next()?.closed,
          next()?.final,
          next() && lock(next()),
          s.honourCatchUp,
          remaining(),
          s.rs,
          basePicks(e),
          s.players.includes(d.rival),
        ]);
      const prior = fingerprint();
      if (!isCatchUp) remember(f);
      pending = false;
      try {
        await refresh();
      } catch (err) {
        pending = true;
        throw err;
      }
      if (
        !s.id ||
        (sealed() && !(isCatchUp && canSubmitCatchUp(next()))) ||
        prior !== fingerprint() ||
        pending
      ) {
        scrollTo(0, 0);
        return toast("League updated. Review your draft and save again.");
      }
      f = app.querySelector<HTMLFormElement>("#picks")!;
      if (!f) return;
    }
    let p: PickRow = { ...empty(), ...buildPickPayload(e, d, isCatchUp) };
    if (
      p.chip === chips[3] &&
      (!p.rival || p.rival === s.id || !s.players.includes(p.rival))
    )
      throw Error("Choose another player as your rival for Betrayal.");
    if (
      p.chip === chips[4] &&
      (!p.rival || p.rival === s.id || !s.players.includes(p.rival))
    )
      throw Error("Choose another player to target with the Poisoned Chalice.");
    if (
      (p.chip === chips[0] || p.chip === chips[1]) &&
      !e.closed &&
      !e.noBan &&
      p.target !== "ban" &&
      p.target !== "kill"
    ) {
      const chosen = await askTarget(p.chip, p.ban, p.kill);
      if (!chosen) return;
      p.target = chosen;
      const targetEl = f.querySelector<HTMLSelectElement>('select[name="target"]');
      if (targetEl) {
        targetEl.value = chosen;
        targetEl.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    finalizePickTarget(p);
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
    if (e.id === "1") {
      if (!s.cast.length) {
        if (p.count < 1 || p.count > 5)
          throw Error("Choose 1 to 5 starting Traitors.");
        if (p.dice && p.dice.length && p.dice.length !== p.count)
          p.dice = p.dice.slice(0, p.count);
      } else if (p.original.length < 1 || p.original.length !== p.count) {
        const target = Math.min(5, Math.max(1, p.count || 3));
        throw Error(
          `Select ${target} starting Traitor${target === 1 ? "" : "s"} (${p.original.length} selected).`,
        );
      }
    }
    if (invalidNames(p).length)
      throw Error("Someone has left. Review your picks.");
    const sealRows: Array<{ label: string; value: string }> = [];
    if (e.id === "1") {
      sealRows.push({
        label: `Starting Traitors (${p.count})`,
        value: p.original.length
          ? p.original.join(", ")
          : p.dice?.length
            ? p.dice.map((n) => `Seat #${n}`).join(", ")
            : "None",
      });
      sealRows.push({ label: "Traitors removed", value: String(p.removed) });
      for (const t of twistList) {
        const val =
          t.key === "earlyRemoval"
            ? earlyRemovalLabel(p[t.key]) || ""
            : (p[t.key] as string) || "";
        if (val) sealRows.push({ label: t.short, value: val });
      }
    }
    if (!e.noBan && f.querySelector('[name="ban"]')) {
      sealRows.push({ label: "Banished", value: p.ban || "None" });
    }
    if (!e.closed && f.querySelector('[name="kill"]')) {
      sealRows.push({ label: "Murdered", value: p.kill || "None" });
    }
    if (!e.final && !isCatchUp && !(e.noBan && e.closed)) {
      const chipDetail = p.chip
        ? p.chip +
          (p.chip === "Dagger"
            ? ` · ${p.target === "kill" ? "Murder" : "Banishment"}`
            : p.chip === "Split Vote"
              ? ` · ${p.target === "kill" ? "Murder" : "Banishment"}${p.extra ? ` (+ ${p.extra})` : ""}`
              : p.chip === "Betrayal" && p.rival
                ? ` · vs ${cap(p.rival)}`
                : p.chip === "Poisoned Chalice" && p.rival
                  ? ` · ${cap(p.rival)}`
                  : "")
        : "None";
      sealRows.push({ label: "Chip", value: chipDetail });
      if (p.personalShield) {
        sealRows.push({ label: "Safe Passage", value: "Active" });
      }
    }
    if (e.id !== "1" && !e.final && f.querySelector('[name="shield"]')) {
      sealRows.push({ label: "Shield", value: p.shield || "None" });
    }
    if (p.offer) {
      sealRows.push({ label: "Recruitment", value: p.offer });
    }
    if (e.final) {
      sealRows.push({
        label: "All In",
        value: `${p.side} (${p.stake} pts)`,
      });
      sealRows.push({
        label: "Prize winners",
        value: p.last.join(", ") || "None",
      });
    }
    if (
      !(await ask(
        isCatchUp
          ? "Only submit before watching."
          : `You can still change them anytime before ${fmtLockTime(lock(e))}.`,
        {
          title: isCatchUp
            ? `Seal Episode ${e.id} catch-up picks?`
            : `Seal Episode ${e.id} predictions?`,
          rows: sealRows,
          confirmLabel: "Seal picks",
        },
      ))
    )
      return;
    if (cloud) {
      const button = f.querySelector<HTMLButtonElement>(
        ".savebar button.primary",
      )!;
      const label = button.textContent;
      button.textContent = "Saving…";
      f.setAttribute("aria-busy", "true");
      f.inert = true;
      try {
        const epFlags = e.final
          ? "final"
          : e.noBan && e.closed
            ? "noBan+closed"
            : e.noBan
              ? "noBan"
              : e.closed
                ? "closed"
                : "open";
        const isLateArrival =
          +e.id === 2 && !e.final && !s.ps["1"]?.[s.id] && !visible().some((a) => s.ps[a.id]?.[s.id]);
        const mode = isCatchUp
          ? "catch-up"
          : isLateArrival
            ? "late arrival"
            : s.ps[e.id]?.[s.id]
              ? "edit"
              : "new";
        lastErrorCtx = {
          action: `Save Ep ${e.id} picks`,
          ep: `${e.id} (${epFlags})`,
          mode,
          chip: `${p.chip || "None"}${p.personalShield ? " + Safe Passage" : ""}`,
          target: p.target || "(blank)",
        };
        await cloud.save(
          e,
          s.id,
          p,
          s.ps[e.id]?.[s.id],
          s.leagueId,
          s.chipRefreshEps,
          isCatchUp,
        );
      } finally {
        f.inert = false;
        f.removeAttribute("aria-busy");
        button.textContent = label;
      }
    }
    (s.ps[e.id] ??= {})[s.id] = p;
    s.submitted[s.id] = e.id;
    (s.chipSubmitted ??= {})[s.id] = p.chip ? e.id : "";
    lsSet(guideKey(), "1");
    editing = false;
    catchUpMode = false;
    clearDraft(e);
    sfx("save");
    render();
    app.querySelector(".receipt")?.classList.add("justSaved");
    scrollTo(0, 0);
    toast(
      isCatchUp
        ? "Catch-up picks sealed ✓ Break the seal after watching."
        : `Predictions sealed ✓ You can edit until ${fmtLockTime(lock(e))}.`,
    );
    return;
  }
  if (f.getAttribute("id") === "chipSettings") {
    const raw = (d.chipRefreshEps || "").trim();
    const parsed = raw
      ? split(raw).map((v) => {
          if (!/^\d+$/.test(v))
            throw Error("Enter whole episode numbers (2 to 30), separated by commas.");
          return Number(v);
        })
      : [];
    if (parsed.length > 4)
      throw Error("You can set at most 4 chip-refresh episodes.");
    if (parsed.some((n) => n < 2 || n > 30))
      throw Error("Each chip-refresh episode must be between 2 and 30.");
    if (new Set(parsed).size !== parsed.length)
      throw Error("Remove duplicate episode numbers.");
    const nextEps = normalizeChipRefreshEps(parsed);
    const oldEps = normalizeChipRefreshEps(s.chipRefreshEps);
    const changed = JSON.stringify(nextEps) !== JSON.stringify(oldEps);
    const hasActivity = s.eps.some(
      (ep) =>
        Object.keys(s.ps[ep.id] || {}).length > 0 ||
        Object.values(s.submitted).some((sub) => +sub >= +ep.id),
    );
    if (
      changed &&
      hasActivity &&
      !(await ask(
        "Changing chip-refresh episodes affects future chip rounds and will not retroactively re-key chips already saved. Continue?",
      ))
    )
      return;
    if (cloud) await cloud.saveSettings(nextEps);
    s.chipRefreshEps = nextEps;
    record(
      "Updated chip refresh episodes · " + (nextEps.join(", ") || "none"),
    );
  }
  if (f.getAttribute("id") === "cast") {
    let names = split(d.cast);
    if (!names.length) throw Error("Add cast names.");
    if (
      s.cast.length &&
      s.cast.some((n) => !names.includes(n)) &&
      !(await ask(
        "Removing or renaming cast can invalidate earlier picks. Continue?",
      ))
    )
      return;
    const seats = assignCastSeats(names, s.castSeats || []);
    const photos = mergeCastPhotos(names, s.castPhotos);
    if (cloud)
      await cloud.put("config/cast", {
        names,
        seats,
        ...(Object.keys(photos).length ? { photos } : {}),
      });
    s.castPhotos = photos;
    record("Updated cast");
    s.cast = names;
    s.castSeats = seats;
  }
  if (f.getAttribute("id") === "schedule") {
    const existing = s.eps[draft];
    const cleanNote = (d.note || "").trim().slice(0, 280);
    const existingLocked = !!(existing && lock(existing) <= now());
    const existingUkTime = existing ? millisToUkTime(lock(existing)) : "20:00";
    const lockTime = d.lockTime || existingUkTime;
    const lockMs =
      existingLocked &&
      d.date === existing.date &&
      lockTime === existingUkTime
        ? lock(existing)
        : ukDateTimeToMillis(d.date, lockTime);
    const banPool = [
      ...f.querySelectorAll<HTMLInputElement>('input[name="banPool"]:checked'),
    ].map((el) => el.value);
    const killPool = [
      ...f.querySelectorAll<HTMLInputElement>('input[name="killPool"]:checked'),
    ].map((el) => el.value);
    let e: Episode = {
      id: String(draft + 1),
      date: d.date,
      lock: lockMs,
      noBan: d.noBan === "Closed",
      closed: d.closed === "Closed",
      final: d.final === "Final",
      ...(banPool.length ? { banPool } : {}),
      ...(killPool.length ? { killPool } : {}),
      ...(cleanNote ? { note: cleanNote } : {}),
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
      existing &&
      lock(existing) <= now() &&
      (e.date !== existing.date || lockMs !== lock(existing))
    )
      throw Error("A locked episode cannot be reopened.");
    if (
      existing &&
      (e.final !== existing.final ||
        e.closed !== existing.closed ||
        !!e.noBan !== !!existing.noBan) &&
      !(await ask(
        "Changing the stage, banishment, or murder setting after picks may have been submitted can affect wagers, chips, or picks for Episode " +
          e.id +
          ". Continue?",
      ))
    )
      return;
    if (cloud) {
      if (!existing && s.eps.length) {
        if (!(await cloud.appendDates(s.eps, [e], true))) {
          await refresh();
          throw Error(
            "The schedule changed. Check the latest dates before adding an episode.",
          );
        }
      } else await cloud.schedule(e);
    }
    record("Updated episode " + e.id + " · " + e.date + " " + lockTime);
    s.eps[draft] = e;
  }
  if (f.getAttribute("id") === "result") {
    let e = s.eps[draft],
      selectedTwists = [
        ...f.querySelectorAll<HTMLInputElement>('input[name="twist"]:checked'),
      ].map((el) => el.value),
      r: Result = {
        ban: split(d.ban || ""),
        kill: split(d.kill || ""),
        offer: split(d.offer || ""),
        shield: split(d.shield || ""),
        departed: split(d.departed || ""),
        returned: split(d.returned || ""),
        original: split(d.original || ""),
        removed: +d.removed || 0,
        side: d.side || "",
        last: split(d.last || ""),
        twists: selectedTwists,
      };
    if (
      [
        r.ban,
        r.kill,
        r.offer,
        r.shield || [],
        r.departed,
        r.returned || [],
        r.original,
        r.last,
      ]
        .flat()
        .some((n) => !s.cast.includes(n))
    )
      throw Error("Use exact cast names.");
    const leaving = [...r.ban, ...r.kill, ...r.departed];
    if (new Set(leaving).size !== leaving.length)
      throw Error(
        "Each departure should appear only once. Check the names and categories.",
      );
    if (
      new Set(r.original).size !== r.original.length ||
      new Set(r.last).size !== r.last.length
    )
      throw Error("Check for repeated names in the results.");
    const earlierGone = new Set<string>();
    for (const a of s.eps
      .filter((x) => +x.id < +e.id && s.rs[x.id])
      .sort((x, y) => +x.id - +y.id)) {
      const prev = s.rs[a.id];
      for (const n of prev.returned || []) earlierGone.delete(n);
      for (const n of [...prev.ban, ...prev.kill, ...prev.departed])
        earlierGone.add(n);
    }
    const repeatOut = [...leaving, ...r.offer, ...(r.shield || []), ...r.last].filter(
      (n) => earlierGone.has(n) && !(r.returned || []).includes(n),
    );
    if (
      repeatOut.length &&
      !(await ask(
        "Already eliminated in an earlier episode: " +
          [...new Set(repeatOut)].join(", ") +
          ". Publish anyway?",
      ))
    )
      return;
    const hasEarlyExit =
      selectedTwists.includes("earlyExit") ||
      s.eps.some(
        (x) => +x.id < +e.id && !!s.rs[x.id]?.twists?.includes("earlyExit"),
      );
    if (
      selectedTwists.includes("earlyReturn") &&
      !hasEarlyExit &&
      !(await ask(
        "“Early exit returns” is ticked, but “Early removal twist” hasn’t been logged in this or an earlier episode. Publish anyway?",
      ))
    )
      return;
    if (e.noBan && r.ban.length) {
      r.departed = [...new Set([...r.departed, ...r.ban])];
      r.ban = [];
    }
    if (e.closed && r.kill.length) {
      r.departed = [...new Set([...r.departed, ...r.kill])];
      r.kill = [];
    }
    const before = scores(),
      after = tally(
        s.players,
        visible(),
        s.ps,
        { ...s.rs, [e.id]: r },
        s.games,
        day(now()),
        seatOrder(),
      );
    const impactRows = s.players
      .map((i) => {
        const b = before[i].total,
          a = after[i].total,
          diff = a - b;
        return `<div class="pubRow"><span>${esc(cap(i))}</span><strong>${b} → ${a}${diff > 0 ? ` <em class="pubDelta">+${diff}</em>` : diff < 0 ? ` <em class="pubDelta neg">${diff}</em>` : ""}</strong></div>`;
      })
      .join("");
    const summaryRows = [
      r.ban.length ? ["Banished", r.ban.join(", ")] : null,
      r.kill.length ? ["Murdered", r.kill.join(", ")] : null,
      r.departed.length ? ["Other departures", r.departed.join(", ")] : null,
      r.returned?.length ? ["Returned", r.returned.join(", ")] : null,
      r.offer.length ? ["Recruitment offered", r.offer.join(", ")] : null,
      r.shield?.length ? ["Shield winner(s)", r.shield.join(", ")] : null,
      r.twists?.length ? ["Twists revealed", r.twists.map(twistLabel).join(", ")] : null,
      e.id === "1"
        ? ["Starting Traitors", r.original.join(", ") || "Not entered"]
        : null,
      e.final ? ["Winners", `${r.side} · ${r.last.join(", ")}`] : null,
    ]
      .filter((x): x is [string, string] => !!x)
      .map(
        ([lbl, val]) =>
          `<div class="pubRow"><span class="pubLbl">${esc(lbl)}</span><strong>${esc(val)}</strong></div>`,
      )
      .join("");
    const confirmedPublish = await new Promise<boolean>((resolve) => {
      const dlg = document.createElement("dialog");
      dlg.className = "publishConfirm";
      dlg.innerHTML =
        `<h2>Publish Episode ${esc(e.id)}?</h2>` +
        `<div class="pubSec"><div class="eyebrow">League score preview</div>${impactRows}</div>` +
        (summaryRows
          ? `<div class="pubSec"><div class="eyebrow">Confirmed results</div>${summaryRows}</div>`
          : "") +
        `<p class="pubFoot">These results apply to all leagues.</p>` +
        `<div class="pubBtns"><button type="button" class="quiet" value="cancel">Cancel</button><button type="button" class="primary" value="ok">Confirm &amp; publish</button></div>`;
      const finish = (ok: boolean) => {
        dlg.close();
        dlg.remove();
        resolve(ok);
      };
      dlg.querySelector('[value="cancel"]')?.addEventListener("click", () => finish(false));
      dlg.querySelector('[value="ok"]')?.addEventListener("click", () => finish(true));
      dlg.addEventListener("cancel", (ev) => {
        ev.preventDefault();
        finish(false);
      });
      document.body.append(dlg);
      dlg.showModal();
    });
    if (!confirmedPublish) return;
    if (cloud) await cloud.publish(e.id, r);
    s.rs[e.id] = r;
    record("Published episode " + e.id);
    if ((f as any)._releaseVoteNow) {
      if (s.seen < +e.id) s.seen = +e.id;
      const nextEp = s.eps[+e.id];
      if (nextEp) {
        draft = +e.id;
        toast("Published Ep " + e.id + " · Vote Now open for Ep " + nextEp.id);
      }
    }
  }
  await refresh();
  if (!(f as any)._releaseVoteNow) toast("Saved");
}
app.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const f = ev.target as HTMLFormElement;
  const sub = (ev as SubmitEvent).submitter as HTMLButtonElement | null;
  (f as any)._releaseVoteNow = sub?.name === "releaseVoteNow";
  run(() => form(f));
});
app.addEventListener("click", (ev) => {
  if (suppressNextCastClick) {
    suppressNextCastClick = false;
    return;
  }
  const cp = (ev.target as Element | null)?.closest<HTMLButtonElement>("[data-chip-pick]");
  if (cp && !cp.disabled) {
    const val = cp.dataset.chipPick!;
    const formEl = cp.closest("form");
    const inp = formEl?.querySelector<HTMLInputElement>('input[name="chip"]');
    if (!inp) return;
    const nextVal = inp.value === val ? "" : val;
    inp.value = nextVal;
    formEl?.querySelectorAll<HTMLButtonElement>("[data-chip-pick]").forEach((b) => {
      const on = b.dataset.chipPick === nextVal;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  const st = (ev.target as Element | null)?.closest<HTMLButtonElement>("[data-shield-toggle]");
  if (st && !st.disabled) {
    const formEl = st.closest("form");
    const inp = formEl?.querySelector<HTMLInputElement>('input[name="personalShield"]');
    if (!inp) return;
    const nextOn = inp.value !== "1";
    inp.value = nextOn ? "1" : "";
    st.classList.toggle("active", nextOn);
    st.setAttribute("aria-pressed", String(nextOn));
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
    if (nextOn) triggerChipFx("Safe Passage");
    return;
  }
  const sp = (ev.target as Element | null)?.closest<HTMLButtonElement>("[data-single-pick]");
  const optToggle = (ev.target as Element | null)?.closest<HTMLButtonElement>("[data-opt-toggle]");
  if (optToggle) {
    const block = optToggle.closest<HTMLElement>(".optPickBlock");
    if (!block) return;
    const isOpen = block.classList.toggle("isOpen");
    const bodyEl = block.querySelector<HTMLElement>(".optPickBody");
    if (bodyEl) bodyEl.inert = !isOpen;
    optToggle.setAttribute("aria-expanded", String(isOpen));
    return;
  }
  const optYN = (ev.target as Element | null)?.closest<HTMLButtonElement>("[data-opt-yesno]");
  if (optYN) {
    const fieldName = optYN.dataset.optFor!;
    const wantYes = optYN.dataset.optYesno === "yes";
    const block = optYN.closest<HTMLElement>(".optPickBlock");
    if (!block) return;
    block.classList.toggle("isOpen", wantYes);
    const bodyEl = block.querySelector<HTMLElement>(".optPickBody");
    if (bodyEl) bodyEl.inert = !wantYes;
    block.querySelector<HTMLButtonElement>("[data-opt-toggle]")?.setAttribute("aria-expanded", String(wantYes));
    block.querySelectorAll<HTMLButtonElement>("[data-opt-yesno]").forEach((btn) => {
      const active = (btn.dataset.optYesno === "yes") === wantYes;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
    if (!wantYes) {
      const inp = block.querySelector<HTMLInputElement>(`input[name="${fieldName}"]`);
      if (inp && inp.value) {
        inp.value = "";
        block.querySelectorAll<HTMLButtonElement>("[data-single-pick]").forEach((b) => {
          b.classList.remove("active");
          b.setAttribute("aria-pressed", "false");
        });
        const cnt = block.querySelector<HTMLElement>(`[data-single-count="${fieldName}"]`);
        if (cnt)
          cnt.textContent =
            fieldName === "offer"
              ? "Optional · +20 right, −5 wrong"
              : "Optional · +5 right, 0 on miss";
        inp.dispatchEvent(new Event("input", { bubbles: true }));
        inp.dispatchEvent(new Event("change", { bubbles: true }));
      }
    }
    return;
  }
  if (sp) {
    const fieldName = sp.dataset.singlePick!;
    const name = sp.dataset.singleName!;
    const wrap = sp.closest(".photoField");
    const inp = wrap?.querySelector<HTMLInputElement>(`[name="${fieldName}"]`);
    if (!inp) return;
    const nextVal = inp.value === name ? "" : name;
    inp.value = nextVal;
    wrap?.querySelectorAll<HTMLButtonElement>("[data-single-pick]").forEach((b) => {
      const on = b.dataset.singleName === nextVal;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    const cnt = wrap?.querySelector<HTMLElement>(`[data-single-count="${fieldName}"]`);
    if (cnt) cnt.textContent = nextVal || (fieldName === "offer" ? "Optional · +20 right, −5 wrong" : "Optional · +5 right, 0 on miss");
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  const sc = (ev.target as Element | null)?.closest<HTMLButtonElement>("[data-single-clear]");
  if (sc) {
    const fieldName = sc.dataset.singleClear!;
    const wrap = sc.closest(".photoField");
    const inp = wrap?.querySelector<HTMLInputElement>(`[name="${fieldName}"]`);
    if (!inp) return;
    inp.value = "";
    wrap?.querySelectorAll<HTMLButtonElement>("[data-single-pick]").forEach((b) => {
      b.classList.remove("active");
      b.setAttribute("aria-pressed", "false");
    });
    const cnt = wrap?.querySelector<HTMLElement>(`[data-single-count="${fieldName}"]`);
    if (cnt) cnt.textContent = fieldName === "offer" ? "Optional · +20 right, −5 wrong" : "Optional · +5 right, 0 on miss";
    inp.dispatchEvent(new Event("input", { bubbles: true }));
    inp.dispatchEvent(new Event("change", { bubbles: true }));
    return;
  }
  const chip = (ev.target as Element | null)?.closest<HTMLButtonElement>("[data-pick-target]");
  if (!chip) return;
  const fieldName = chip.dataset.pickTarget!;
  const name = chip.dataset.pickName!;
  const formEl = chip.closest("form");
  const inp = formEl?.querySelector<HTMLInputElement>(`[name="${fieldName}"]`);
  if (!inp) return;
  const cur = split(inp.value);
  const next = cur.includes(name) ? cur.filter((x) => x !== name) : [...cur, name];
  inp.value = next.join(", ");
  const isOn = next.includes(name);
  chip.classList.toggle("active", isOn);
  chip.setAttribute("aria-pressed", String(isOn));
  const summary = formEl?.querySelector<HTMLElement>(`[data-pick-count="${fieldName}"]`);
  if (summary) summary.textContent = next.length ? next.join(", ") : "None selected";
});
let suppressNextCastClick = false;
let portraitHoldTimer: number | undefined;
let portraitHold: { x: number; y: number; name: string; src: string; fired: boolean } | null = null;
function openPortraitZoom(name: string, src: string) {
  if (document.querySelector("dialog.portraitZoom")) return;
  const d = document.createElement("dialog");
  d.className = "portraitZoom";
  d.setAttribute("aria-label", name);
  d.innerHTML = `<img src="${esc(src)}" alt="${esc(name)}" decoding="async"><p><strong>${esc(name)}</strong><br><small>Tap anywhere to close</small></p>`;
  const openedAt = performance.now();
  d.addEventListener("click", () => {
    if (performance.now() - openedAt < 250) return;
    d.close();
  });
  d.addEventListener("close", () => d.remove());
  document.body.append(d);
  if (typeof d.showModal === "function") d.showModal();
  else d.setAttribute("open", "");
}
function firePortraitZoom(name: string, src: string) {
  clearTimeout(portraitHoldTimer);
  if (portraitHold) portraitHold.fired = true;
  suppressNextCastClick = true;
  openPortraitZoom(name, src);
}
app.addEventListener("pointerdown", (ev) => {
  if (ev.pointerType === "mouse" && ev.button !== 0) return;
  suppressNextCastClick = false;
  const tile = (ev.target as HTMLElement).closest<HTMLButtonElement>(".castTile.hasPhoto");
  if (!tile) return;
  const img = tile.querySelector<HTMLImageElement>(".castPhoto");
  const name =
    tile.dataset.origPick ||
    tile.dataset.offerPick ||
    tile.dataset.pickName ||
    tile.dataset.singleName ||
    tile.querySelector("span")?.textContent?.trim() ||
    "";
  if (!img || !name) return;
  clearTimeout(portraitHoldTimer);
  portraitHold = { x: ev.clientX, y: ev.clientY, name, src: img.src, fired: false };
  portraitHoldTimer = window.setTimeout(() => {
    if (portraitHold && !portraitHold.fired) {
      firePortraitZoom(portraitHold.name, portraitHold.src);
    }
  }, 380);
});
app.addEventListener("pointerup", () => {
  clearTimeout(portraitHoldTimer);
  portraitHold = null;
});
app.addEventListener("pointercancel", () => {
  clearTimeout(portraitHoldTimer);
});
app.addEventListener("pointermove", (ev) => {
  if (!portraitHold) return;
  if (Math.hypot(ev.clientX - portraitHold.x, ev.clientY - portraitHold.y) > 12) {
    clearTimeout(portraitHoldTimer);
    portraitHold = null;
  }
});
app.addEventListener("contextmenu", (ev) => {
  const tile = (ev.target as HTMLElement).closest<HTMLButtonElement>(".castTile.hasPhoto");
  if (!tile) return;
  ev.preventDefault();
  const img = tile.querySelector<HTMLImageElement>(".castPhoto");
  const name =
    tile.dataset.origPick ||
    tile.dataset.offerPick ||
    tile.dataset.pickName ||
    tile.dataset.singleName ||
    tile.querySelector("span")?.textContent?.trim() ||
    "";
  if (img && name) firePortraitZoom(name, img.src);
});
app.addEventListener("dblclick", (ev) => {
  const tile = (ev.target as HTMLElement).closest<HTMLButtonElement>(".castTile.hasPhoto");
  if (!tile) return;
  const img = tile.querySelector<HTMLImageElement>(".castPhoto");
  const name =
    tile.dataset.origPick ||
    tile.dataset.offerPick ||
    tile.dataset.pickName ||
    tile.dataset.singleName ||
    tile.querySelector("span")?.textContent?.trim() ||
    "";
  if (!img || !name) return;
  openPortraitZoom(name, img.src);
});
app.addEventListener("click", (ev) => {
  const targetBtn = (ev.target as HTMLElement).closest("button");
  if (!targetBtn) return;
  const room = targetBtn.dataset.room;
  if (room === "ban" || room === "kill") {
    const field = targetBtn.form?.elements.namedItem(room);
    if (field instanceof HTMLSelectElement && !field.disabled)
      openPrediction(field, room, name => s.castPhotos?.[name] || OFFICIAL_CAST_PHOTOS[name]);
    return;
  }
  if (targetBtn.dataset.origCount) {
    const f = targetBtn.closest<HTMLFormElement>("#picks");
    if (!f) return;
    const n = +targetBtn.dataset.origCount;
    const countInput = f.querySelector<HTMLInputElement>('input[name="count"]');
    if (countInput) countInput.value = String(n);
    f.querySelectorAll<HTMLButtonElement>("[data-orig-count]").forEach((b) => {
      const active = +b.dataset.origCount! === n;
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    const selected = [
      ...f.querySelectorAll<HTMLButtonElement>("[data-orig-pick].active"),
    ];
    while (selected.length > n) {
      const drop = selected.pop()!;
      drop.classList.remove("active");
      drop.setAttribute("aria-pressed", "false");
    }
    const diceInput = f.querySelector<HTMLInputElement>('input[name="dice"]');
    if (diceInput && !diceInput.value) renderDiceDisplay(f, []);
    if (diceInput && diceInput.value) {
      const cur = diceInput.value
        .split(",")
        .map(Number)
        .filter((x) => Number.isInteger(x) && x >= 1 && x <= 30);
      const nextDice = rollUniqueSeats(n, cur);
      diceInput.value = nextDice.join(",");
      renderDiceDisplay(f, nextDice);
    }
    syncOrigGrid(f);
    f.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (targetBtn.dataset.rollDice) {
    const f = targetBtn.closest<HTMLFormElement>("#picks");
    if (!f) return;
    const n = Math.min(
      5,
      Math.max(1, +(f.querySelector<HTMLInputElement>('input[name="count"]')?.value || 3)),
    );
    const rolled = rollUniqueSeats(n);
    const diceInput = f.querySelector<HTMLInputElement>('input[name="dice"]');
    if (diceInput) diceInput.value = rolled.join(",");
    renderDiceDisplay(f, rolled);
    targetBtn.textContent = "🎲 Re-roll seats";
    updateReviewPanel(f);
    f.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (targetBtn.dataset.rollCast) {
    const f = targetBtn.closest<HTMLFormElement>("#picks");
    if (!f) return;
    const n = Math.min(
      5,
      Math.max(1, +(f.querySelector<HTMLInputElement>('input[name="count"]')?.value || 3)),
    );
    const tiles = [
      ...f.querySelectorAll<HTMLButtonElement>("[data-orig-pick]"),
    ];
    const pool = [...tiles];
    for (let i = pool.length - 1; i > 0; i--) {
      const buf = new Uint32Array(1);
      crypto.getRandomValues(buf);
      const j = buf[0] % (i + 1);
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const chosen = new Set(pool.slice(0, n));
    tiles.forEach((b) => {
      const active = chosen.has(b);
      b.classList.toggle("active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    syncOrigGrid(f);
    f.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (targetBtn.dataset.offerPick || targetBtn.dataset.offerClear) {
    const f = targetBtn.closest<HTMLFormElement>("#picks");
    if (!f) return;
    if (suppressNextCastClick) {
      suppressNextCastClick = false;
      return;
    }
    const input = f.querySelector<HTMLInputElement>('input[name="offer"]');
    const picked = targetBtn.dataset.offerClear
      ? ""
      : targetBtn.classList.contains("active")
        ? ""
        : targetBtn.dataset.offerPick || "";
    if (input) input.value = picked;
    f.querySelectorAll<HTMLButtonElement>("[data-offer-pick]").forEach((b) => {
      const isAct = b.dataset.offerPick === picked;
      b.classList.toggle("active", isAct);
      b.setAttribute("aria-pressed", String(isAct));
      if (!isAct) b.blur();
    });
    const counter = f.querySelector("#offerCounter");
    if (counter) {
      counter.textContent = picked ? "Picked · " + picked : "None selected (skip)";
    }
    const head = counter?.parentElement;
    if (head) {
      const existingClear = head.querySelector("[data-offer-clear]");
      if (picked && !existingClear) {
        head.insertAdjacentHTML("beforeend", '<button type="button" class="quiet" data-offer-clear="1">Clear</button>');
      } else if (!picked && existingClear) {
        existingClear.remove();
      }
    }
    updateReviewPanel(f);
    f.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (targetBtn.dataset.origPick) {
    const f = targetBtn.closest<HTMLFormElement>("#picks");
    if (!f) return;
    if (suppressNextCastClick) {
      suppressNextCastClick = false;
      return;
    }
    const maxN = +(f.querySelector<HTMLInputElement>('input[name="count"]')?.value || 3);
    const active = targetBtn.classList.contains("active");
    if (!active) {
      const cur = f.querySelectorAll("[data-orig-pick].active").length;
      if (cur >= maxN) {
        if (maxN < 5) {
          const nextCount = maxN + 1;
          const countInput = f.querySelector<HTMLInputElement>('input[name="count"]');
          if (countInput) countInput.value = String(nextCount);
          f.querySelectorAll<HTMLButtonElement>("[data-orig-count]").forEach((b) => {
            const isNow = +b.dataset.origCount! === nextCount;
            b.classList.toggle("active", isNow);
            b.setAttribute("aria-pressed", String(isNow));
          });
          toast(`Updated to ${nextCount} starting Traitors.`);
        } else {
          toast("You’ve already selected 5 Traitors. Tap one to deselect.");
          return;
        }
      }
    }
    targetBtn.classList.toggle("active", !active);
    targetBtn.setAttribute("aria-pressed", String(!active));
    if (active) targetBtn.blur();
    syncOrigGrid(f);
    f.dispatchEvent(new Event("input", { bubbles: true }));
    return;
  }
  if (targetBtn.dataset.reviewTarget) {
    const f = targetBtn.closest<HTMLFormElement>("#picks");
    const panels = f
      ? [...f.querySelectorAll<HTMLElement>(":scope > .panel")]
      : [];
    const idx = panels.findIndex(
      (p) => p.dataset.reviewSection === targetBtn.dataset.reviewTarget,
    );
    if (idx >= 0) {
      const stepBtns = app.querySelectorAll<HTMLButtonElement>(".steps button");
      if (stepBtns[idx]) stepBtns[idx].click();
      else panels[idx].scrollIntoView({ behavior: "smooth", block: "start" });
    }
    return;
  }
  let a = targetBtn.dataset.act;
  if (a) run(() => action(a));
});
function rollUniqueSeats(count: number, keep: number[] = [], maxSeat = 22) {
  const out = [...new Set(keep.filter((x) => x >= 1 && x <= maxSeat))].slice(
    0,
    count,
  );
  const avail = Array.from({ length: maxSeat }, (_, i) => i + 1).filter(
    (x) => !out.includes(x),
  );
  while (out.length < count && avail.length) {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const idx = buf[0] % avail.length;
    out.push(avail.splice(idx, 1)[0]);
  }
  return out.sort((a, b) => a - b);
}
function renderDiceDisplay(f: HTMLFormElement, seats: number[]) {
  const count = f.querySelector("#diceCount");
  if (count) count.textContent = f.querySelector<HTMLInputElement>("[name=count]")?.value || "3";
  const box = f.querySelector("#origDiceDisplay");
  if (!box) return;
  box.innerHTML = seats.length
    ? seats.map((n) => `<span class="diceSeat">Seat #${n}</span>`).join("")
    : "<small>No seat numbers rolled yet (optional; you can also wait for the cast, usually announced on New Year’s Day).</small>";
}
function syncOrigGrid(f: HTMLFormElement) {
  const maxN = +(f.querySelector<HTMLInputElement>('input[name="count"]')?.value || 3);
  const picks = [
    ...f.querySelectorAll<HTMLButtonElement>("[data-orig-pick].active"),
  ].map((b) => b.dataset.origPick || "");
  for (let i = 0; i < 5; i++) {
    const inp = f.querySelector<HTMLInputElement>(`input[name="o${i}"]`);
    if (inp) inp.value = picks[i] || "";
  }
  const counter = f.querySelector("#origCounter");
  const counterText = `${picks.length} of ${maxN} selected`;
  if (counter && counter.textContent !== counterText)
    counter.textContent = counterText;
  updateReviewPanel(f);
}
function updateReviewPanel(f: HTMLFormElement) {
  const box = f.querySelector("#reviewBody");
  if (!box) return;
  const d = Object.fromEntries(new FormData(f)) as Record<string, string>;
  const orig = [d.o0, d.o1, d.o2, d.o3, d.o4].filter(Boolean);
  const diceSeats = (d.dice || "")
    .split(",")
    .map(Number)
    .filter((x) => Number.isInteger(x) && x >= 1 && x <= 30);
  const sections: string[] = [];
  if (f.querySelector('[data-review-section="orig"] .origGrid')) {
    sections.push(
      `<div class="row line"><span>Starting Traitors (${esc(d.count || "3")})</span><strong>${esc(orig.join(", ") || "None selected")}</strong> <button type="button" class="quiet" data-review-target="orig">Edit</button></div>` +
        `<div class="row line"><span>Total removed</span><strong>${esc(d.removed !== "" && d.removed != null ? d.removed : "—")}</strong></div>`,
    );
  } else if (f.querySelector(".diceBox")) {
    const diceLabel = diceSeats.length
      ? "🎲 " + diceSeats.map((n) => "Seat #" + n).join(", ")
      : "No names yet. Roll now or return before lock to earn name points.";
    sections.push(
      `<div class="row line"><span>Starting Traitors (${esc(d.count || "3")})</span><strong>${esc(diceLabel)}</strong> <button type="button" class="quiet" data-review-target="orig">Edit</button></div>` +
        `<div class="row line"><span>Total removed</span><strong>${esc(d.removed !== "" && d.removed != null ? d.removed : "—")}</strong></div>`,
    );
  } else if (f.querySelector('[data-review-section="late"]')) {
    sections.push(
      `<div class="row line"><span>Traitors removed (late start)</span><strong>${esc(d.removed !== "" && d.removed != null ? d.removed : "—")}</strong> <button type="button" class="quiet" data-review-target="late">Edit</button></div>`,
    );
  }
  if (f.querySelector(".twistGrid")) {
    const twistRows = twistList
      .map((t) => {
        const raw =
          t.key === "earlyRemoval"
            ? earlyRemovalLabel(d[t.key]) || ""
            : d[t.key] || "";
        return (
          `<div class="reviewTwistRow">` +
          `<span>${esc(t.short)}</span>` +
          `<strong${raw ? "" : ' class="muted"'}>${esc(raw || "—")}</strong>` +
          `</div>`
        );
      })
      .join("");
    sections.push(
      `<div class="line reviewTwistBlock">` +
        `<div class="reviewTwistHead"><span>Series twists</span><button type="button" class="quiet" data-review-target="twists">Edit</button></div>` +
        `<div class="reviewTwistList">${twistRows}</div>` +
        `</div>`,
    );
  }
  const tiles: Array<{ lbl: string; val: string }> = [];
  if (f.querySelector('[name="ban"]')) {
    tiles.push({ lbl: "Banished", val: d.ban || "Not picked" });
  }
  if (f.querySelector('[name="kill"]')) {
    tiles.push({ lbl: "Murdered", val: d.kill || "Not picked" });
  }
  if (f.querySelector('[data-review-section="chip"]')) {
    const chipLabel = d.chip
      ? d.chip +
        (["Dagger", "Split Vote"].includes(d.chip) && d.target
          ? ` (${d.target === "ban" ? "Banishment" : "Murder"})`
          : d.chip === "Betrayal" && d.rival
            ? ` (vs ${cap(d.rival)})`
            : d.chip === "Poisoned Chalice" && d.rival
              ? ` (${cap(d.rival)})`
              : "")
      : d.personalShield
        ? "Safe Passage"
        : "None";
    tiles.push({
      lbl: "Active chip",
      val: d.chip && d.personalShield ? `${chipLabel} + Safe Passage` : chipLabel,
    });
  }
  if (f.querySelector('[name="shield"]')) {
    tiles.push({ lbl: "Shield winner", val: d.shield || "None" });
  }
  if (d.offer) {
    tiles.push({ lbl: "Recruitment", val: d.offer });
  }
  if (tiles.length) {
    sections.push(
      `<div class="reviewSummaryGrid">${tiles
        .map(
          (t) =>
            `<div class="revCell"><span class="revLbl">${esc(t.lbl)}</span><strong class="revVal">${esc(t.val)}</strong></div>`,
        )
        .join("")}</div>`,
    );
  }
  if (f.querySelector('[data-review-section="final"]')) {
    const winners = [d.last0, d.last1].filter(Boolean);
    const finalBits = [
      d.side && `All In: ${d.side} (${d.stake !== "" && d.stake != null ? d.stake : "0"} pts)`,
      winners.length && `Prize winners: ${winners.join(", ")}`,
    ].filter(Boolean);
    sections.push(
      `<div class="row line"><span>Final wagers</span><strong>${esc(finalBits.join(" · ") || "None selected")}</strong> <button type="button" class="quiet" data-review-target="final">Edit</button></div>`,
    );
  }
  const nextNote = commissionerNote(next());
  const nextHtml = nextNote + sections.join("");
  if ((box as HTMLElement).dataset.reviewHtml !== nextHtml) {
    (box as HTMLElement).dataset.reviewHtml = nextHtml;
    box.innerHTML = nextHtml;
  }
}
app.addEventListener("change", (ev) => {
  const el = ev.target as HTMLInputElement;
  if (el.dataset?.epCheck) {
    const [epId, keyName] = el.dataset.epCheck.split(":");
    const k = `tno_epcheck_${epId}`;
    let cur: Record<string, boolean> = {};
    try {
      cur = JSON.parse(localStorage.getItem(k) || "{}");
    } catch {}
    cur[keyName] = el.checked;
    try {
      localStorage.setItem(k, JSON.stringify(cur));
    } catch {}
    return;
  }
  const pf = el.closest<HTMLFormElement>("#picks");
  if (pf) updateReviewPanel(pf);
  if (el.name === "ban" || el.name === "kill") {
    const portal = el.closest(".scenePick")?.querySelector<HTMLButtonElement>(".enterRoom");
    if (portal) {
      const val = el.value;
      const ban = el.name === "ban";
      const photo = val ? s.castPhotos?.[val] : "";
      const pickEl = portal.querySelector(".portalPick");
      const rightEl = portal.querySelector(".portalRight");
      if (pickEl) pickEl.textContent = val ? val + " · Tap to change" : ban ? "No name written yet" : "No letter sealed yet";
      if (rightEl) {
        rightEl.innerHTML = val && photo
          ? `<img class="portalAvatar" src="${esc(photo)}" alt="${esc(val)}" width="48" height="48" loading="lazy" decoding="async">`
          : `<span class="portalCta">${ban ? "Write slate ›" : "Seal letter ›"}</span>`;
      }
    }
  }
  if (el.name === "chip") {
    extras(true);
    remember(app.querySelector<HTMLFormElement>("#picks")!);
    const val = (ev.target as HTMLSelectElement).value;
    if (val) triggerChipFx(val);
  }
});
const CHIP_FX_SVGS: Record<string, { cls: string; svg: string }> = {
  Dagger: {
    cls: "fx-dagger",
    svg: '<path d="M14.5 3.5l6 6-11 11-5.5 1.5 1.5-5.5 9-13zM12 6l6 6"/>',
  },
  "Split Vote": {
    cls: "fx-split",
    svg: '<path d="M12 20V10M12 10L6 4M12 10l6-6M6 8V4h4M18 8V4h-4"/>',
  },
  "Clean Sweep": {
    cls: "fx-sweep",
    svg: '<circle cx="12" cy="12" r="9"/><path d="M8.5 12.5l2.5 2.5 5-5.5"/>',
  },
  Betrayal: {
    cls: "fx-betrayal",
    svg: '<path d="M3 10c2.5-3 6-4 9-1 3-3 6.5-2 9 1-1.5 5-5 7-9 5-4 2-7.5 0-9-5z"/>',
  },
  "Poisoned Chalice": {
    cls: "fx-chalice",
    svg: '<path d="M7 4h10v4a5 5 0 0 1-10 0V4zM12 13v6M8 20h8"/>',
  },
  "Safe Passage": {
    cls: "fx-shield",
    svg: '<path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6l7-3z"/>',
  },
};
let chipFxTimer: number | undefined;
function triggerChipFx(name: string) {
  const fx = CHIP_FX_SVGS[name];
  if (!fx) return;
  if (
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return;
  document.querySelector(".chipFxOverlay")?.remove();
  clearTimeout(chipFxTimer);
  const el = document.createElement("div");
  el.className = `chipFxOverlay ${fx.cls}`;
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = `<svg viewBox="0 0 24 24">${fx.svg}</svg>`;
  document.body.append(el);
  chipFxTimer = window.setTimeout(() => el.remove(), 750);
}
let holding: ReturnType<typeof setTimeout> | undefined;
function cancelHold() {
  clearTimeout(holding);
  holding = undefined;
  app.querySelector(".holdingSeal")?.classList.remove("holdingSeal");
}
function hold(ev: Event) {
  const target = ev.target as HTMLElement;
  const button = app.querySelector<HTMLButtonElement>("#hold");
  if (!button || busy || holding || !target.closest("#hold, .castleLetter")) return;
  if (ev instanceof PointerEvent && (!ev.isPrimary || ev.button !== 0)) return;
  ev.preventDefault();
  const card = button.closest(".sealed")!;
  const episode = next();
  card.classList.add("holdingSeal");
  holding = setTimeout(() => {
    cancelHold();
    if (!button.isConnected || document.hidden || busy || next() !== episode) return;
    card.classList.add("breakingSeal");
    sfx("seal");
    void run(async () => {
      try {
        if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
          await new Promise(resolve => setTimeout(resolve, 680));
        if (button.isConnected && next() === episode) await unlock();
      } finally {
        card.classList.remove("breakingSeal");
      }
    });
  }, 1000);
}
app.onpointerdown = hold;
document.addEventListener("keydown", (e) => {
  const input = app.querySelector<HTMLInputElement>("#puzzle input[readonly]");
  if (!input || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || document.querySelector("dialog[open]")) return;
  if (e.target instanceof HTMLElement && e.target !== input && e.target.closest("input, textarea, select, [contenteditable]")) return;
  if (/^[a-z]$/i.test(e.key)) {
    input.value = (input.value + e.key).slice(0, input.maxLength);
  } else if (e.key === "Backspace") {
    input.value = input.value.slice(0, -1);
  } else if (e.key === "Enter" && !(e.target instanceof HTMLElement && e.target.closest("button, a"))) {
    if (!e.repeat) app.querySelector<HTMLButtonElement>('[data-act="game:submit"], #puzzle button')?.click();
  } else return;
  e.preventDefault();
  input.dispatchEvent(new Event("input", {bubbles:true}));
  input.focus({ preventScroll: true });
});
app.addEventListener("input", event => {
  const input = event.target;
  if (!(input instanceof HTMLInputElement) || input.name !== "word") return;
  app.querySelectorAll(".wordSlots i").forEach((slot,i) => slot.textContent = input.value[i] || "");
  revealActiveGuess(app);
});
app.onkeydown = (e) => {
  const chest = e.target instanceof HTMLButtonElement && e.target.dataset.act?.match(/^game:chest(\d+)$/);
  if (chest && e.key.startsWith("Arrow")) {
    const i = Number(chest[1]);
    const delta: Record<string, number> = {
      ArrowUp: -5, ArrowDown: 5,
      ArrowLeft: i % 5 ? -1 : 0, ArrowRight: i % 5 === 4 ? 0 : 1,
    };
    e.preventDefault();
    app.querySelector<HTMLButtonElement>(`[data-act="game:chest${i + delta[e.key]}"]`)?.focus();
    return;
  }
  if ([" ", "Enter"].includes(e.key) && !e.repeat) hold(e);
};
for (let event of ["pointerup", "pointercancel", "keyup", "blur"])
  window.addEventListener(event, cancelHold);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelHold();
});
let today = day(now());
setInterval(() => {
  if (document.hidden) return;
  clockTick();
  updateFreshnessDom();
  if (!busy && !holding && app.querySelector('.sealed[data-phase="airing"]') &&
      next() && now() - lock(next()) >= 3600000) render();
  if (!busy && !holding && s.id && !document.hidden) {
    if (incoming) {
      const old = s.games.filter((g) => g.date === today);
      const rows = incoming;
      incoming = undefined;
      if (JSON.stringify(old) !== JSON.stringify(rows)) {
        s.games = [...s.games.filter((g) => g.date !== today), ...rows];
        if (
          (page === "League" && !isShareOpen()) ||
          (page === "Games" &&
            !app.querySelector('#puzzle, [data-act="game:back"]'))
        )
          render();
      }
    }
    if (
      pending &&
      editing &&
      page === "Picks" &&
      !sealed() &&
      !recap &&
      !app.querySelector("#roundUpdate")
    ) {
      const note = document.createElement("div");
      note.id = "roundUpdate";
      note.setAttribute("role", "status");
      note.innerHTML =
        "Episode or cast details updated. Your draft is safe. " +
        btn("checkRound", "Review changes", "quiet");
      app.querySelector(".savebar")?.before(note);
      toast("Episode or cast details updated. Check your picks before saving.");
    }
    if (
      pending &&
      page !== "Admin" &&
      !editing &&
      !isShareOpen() &&
      !app.querySelector("#puzzle,[name=left],.predictionRoom[open]")
    ) {
      pending = false;
      run(refresh);
      return;
    }
  }

  if (
    s.id &&
    !busy &&
    !holding &&
    !justJoined &&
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
async function loadInvite(inviteCode: string) {
  try {
    return await cloud!.inviteMeta(inviteCode);
  } catch {
    throw Error(
      "This invitation link is no longer valid. Ask your host for a fresh link.",
    );
  }
}
async function start() {
  loadError = false;
  // Use the same public listings checks as the live admin, without loading Firebase.
  if (demo && location.protocol !== "file:") {
    try {
      const res = await fetch("./broadcast.json", { cache: "no-store" });
      if (res.ok) s.eps.push(...additions(await res.json(), s.eps, Date.now()));
    } catch {
      // Offline rehearsals keep the installed dates.
    }
  }
  if (!demo && import.meta.env.VITE_FIREBASE_CONFIG) {
    try {
      cloud = await import("./cloud");
    } catch {
      loadError = true;
      render();
      return;
    }
    void cloud.inviteDeadlines().then(dates=>{
      guestDates=dates;
      if(!s.id){
        const next=guideEpisode();
        if(next)document.querySelectorAll(".storyDeck .lockLine").forEach(el=>{
          el.innerHTML=guideDeadline(next,esc(fmtLockTime(lock(next))),!!el.closest('[data-story="invite"]'));
        });
      }
    }).catch(()=>{ /* Picks always shows the signed-in schedule. */ });
    const hashCode = location.hash.slice(1).split(".")[0];
    let usedBootCache = false;
    if (!recovering && !hashCode) {
      try {
        const raw = localStorage.getItem("tno:bootCache");
        if (raw) {
          const cached = JSON.parse(raw);
          if (cached && typeof cached.id === "string" && cached.id && Array.isArray(cached.eps)) {
            Object.assign(s, blank(), cached);
            synced = "Syncing…";
            usedBootCache = true;
            render();
          }
        }
      } catch {}
    }
    let loaded = false;
    if (!recovering) {
      try {
        loaded = await cloud.load(s, onGamesHistoryReady);
      } catch {
        if (!usedBootCache) {
          loadError = true;
          render();
          return;
        }
        return toast("Offline · showing last synced data.");
      }
    }
    if (!recovering && !loaded && usedBootCache) {
      try { localStorage.removeItem("tno:bootCache"); } catch {}
      s = blank();
    }
    if (!recovering && loaded) {
      markSynced();
      try { localStorage.setItem("tno:bootCache", JSON.stringify(s)); } catch {}
      if (hashCode && /^[\w-]{12,100}$/.test(hashCode) && hashCode !== s.code) {
        const existing = s.myLeagues.find((l) => l.code === hashCode);
        if (existing) {
          await cloud.switchLeague(existing.leagueId || "");
          await cloud.load(s, onGamesHistoryReady);
          markSynced();
          history.replaceState(null, "", location.pathname);
          toast("Switched to " + s.leagueName);
          return render();
        }
        try {
          const meta = await loadInvite(hashCode);
          code = hashCode;
          inviteInfo = {
            leagueId: meta.leagueId,
            leagueName: meta.leagueName,
            hostName: meta.hostName,
            playerCount: meta.playerCount,
          };
          directory = meta.names;
          s.id = "";
          flow = "invite1";
          return render();
        } catch (err: any) {
          history.replaceState(null, "", location.pathname);
          render();
          toast(err.message);
          return;
        }
      }
      localStorage.invite = s.code;
      history.replaceState(null, "", location.pathname);
      return render();
    }
    if (code && /^[\w-]{12,100}$/.test(code)) {
      localStorage.removeItem("invite");
      try {
        const meta = await loadInvite(code);
        inviteInfo = {
          leagueId: meta.leagueId,
          leagueName: meta.leagueName,
          hostName: meta.hostName,
          playerCount: meta.playerCount,
        };
        directory = meta.names;
        if (recovering && !directory[entry])
          throw Error("Reset link no longer valid.");
        localStorage.invite = code;
        // Keep #code in the URL until the player signs in so switching from
        // WhatsApp/in-app browsers to Safari or Chrome preserves the invite.
        flow = recovering ? "invite3" : "invite1";
      } catch (err: any) {
        code = "";
        recovering = false;
        flow = "home";
        render();
        toast(err.message);
        return;
      }
    } else {
      flow = new URLSearchParams(location.search).get("create") === "1" ? "create1" : "home";
    }
  }
  render();
}
function formMatchesSaved(form: HTMLFormElement, e: Episode, saved: PickRow) {
  const d = Object.fromEntries(new FormData(form)) as Record<string, string>;
  const orig = [d.o0, d.o1, d.o2, d.o3, d.o4].filter(Boolean);
  const savedOrig = (saved.original || []).filter(Boolean);
  const sameArr = (a: string[], b: string[]) =>
    a.length === b.length && a.every((v, i) => v === b[i]);
  if (e.id === "1") {
    if ((+d.count || 0) !== (+saved.count || 0)) return false;
    if ((+d.removed || 0) !== (+saved.removed || 0)) return false;
    if (!sameArr(orig, savedOrig)) return false;
    for (const k of [
      "earlyRemoval",
      "secretPair",
      "plainSight",
      "anyRecruit",
      "shieldBlock",
      "secretTraitor",
    ] as const) {
      if ((d[k] || "") !== (saved[k] || "")) return false;
    }
  }
  if (!e.noBan && (d.ban || "") !== (saved.ban || "")) return false;
  if (!e.closed && (d.kill || "") !== (saved.kill || "")) return false;
  if ((d.offer || "") !== (saved.offer || "")) return false;
  if (e.id !== "1" && !e.final && (d.shield || "") !== (saved.shield || ""))
    return false;
  if (!e.final && !(e.noBan && e.closed)) {
    const curChip = d.chip || "";
    if (curChip !== (saved.chip || "")) return false;
    if (curChip && (d.target || "") !== (saved.target || "")) return false;
    if (curChip && (d.extra || "") !== (saved.extra || "")) return false;
    if (curChip && (d.rival || "") !== (saved.rival || "")) return false;
    if (Boolean(d.personalShield) !== Boolean(saved.personalShield)) return false;
  }
  if (e.final) {
    if ((d.side || "Faithful") !== (saved.side || "Faithful")) return false;
    if ((+d.stake || 0) !== (+saved.stake || 0)) return false;
    const last = [d.last0, d.last1].filter(Boolean);
    if (!sameArr(last, (saved.last || []).filter(Boolean))) return false;
  }
  return true;
}
// Running count of required picks beside the save button
function countPicks() {
  const out = document.querySelector("#picked");
  if (!out) return;
  const form = app.querySelector<HTMLFormElement>("#picks");
  const curEp = next();
  const savedPick = curEp ? s.ps[curEp.id]?.[s.id] : undefined;
  const bar = form?.querySelector<HTMLElement>(".savebar");
  const isStepped = !!form?.classList.contains("stepped");
  const unchanged =
    !!(form && curEp && savedPick && !catchUpMode) &&
    formMatchesSaved(form, curEp, savedPick);
  if (bar) {
    if (!isStepped) bar.hidden = unchanged;
    const primaryBtn = bar.querySelector<HTMLButtonElement>("button.primary");
    if (primaryBtn && isStepped) primaryBtn.disabled = unchanged;
  }
  const need = [
    ...document.querySelectorAll<HTMLSelectElement>("#picks select[required]"),
  ];
  const step = app.querySelector<HTMLFormElement>("#picks.stepped")?.dataset.step;
  const status = editing && !unchanged
    ? app.querySelector("#picks")?.getAttribute("data-storage") === "tab"
      ? " · Draft in tab only"
      : " · Local draft only"
    : "";
  const text = step !== undefined
    ? "Step " +
      (Number(step) + 1) +
      " of " +
      app.querySelectorAll(".steps button").length +
      status
    : need.filter((x) => x.value).length +
      " of " +
      need.length +
      " picked" +
      status;
  const saved = !editing && !!curEp && !!savedPick;
  const label = (saved ? "Saved ✓ · " : "") + text;
  out.classList.toggle(
    "urgent",
    editing && !unchanged && !!curEp && lock(curEp) - now() < 600000,
  );
  if (out.textContent !== label) out.textContent = label;
}
app.addEventListener("input", countPicks);
app.addEventListener("input", () => {
  const box = document.getElementById("toast")!;
  if (box.textContent?.startsWith("Please choose")) box.textContent = "";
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
setInterval(() => {
  if (!document.hidden && editing) countPicks();
}, 10000);

// Tap-a-name grids over the cast dropdowns and the host's result boxes
function grids() {
  const pillNames = [
    "chip",
    "target",
    "rival",
    "side",
    ...twistList.map((t) => t.key),
  ];
  app
    .querySelectorAll<HTMLSelectElement>(
      `#picks select:is(${pillNames.map((n) => `[name=${n}]`).join(", ")}):not([data-grid])`,
    )
    .forEach((el) => {
      el.dataset.grid = "1";
      el.classList.add("hiddenSelect");
      el.setAttribute("aria-hidden", "true");
      const isChip = el.name === "chip";
      const isStack = el.name === "earlyRemoval";
      const open = new Set([...el.options].map((o) => o.value).filter(Boolean));
      const box = document.createElement("div");
      box.className = isChip
        ? "choices chipsList"
        : isStack
          ? "choices choicesStack"
          : "choices";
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
                : el.name === "earlyRemoval"
                  ? earlyRemovalLabel(value)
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
      if (pillNames.includes(el.name)) return;
      el.dataset.grid = "1";
      el.classList.add("hiddenSelect");
      el.setAttribute("aria-hidden", "true");
      const trigger = el.closest(".scenePick")?.querySelector<HTMLButtonElement>(".enterRoom");
      if (trigger) {
        el.tabIndex = -1;
        const sync = () => {
          const name = el.value || "Tap to choose";
          trigger.querySelector("strong")!.textContent = name;
          trigger.setAttribute("aria-label", (el.name === "ban" ? "Banished" : "Murdered") + ", " + name);
        };
        sync();
        el.addEventListener("input", sync);
        el.addEventListener("invalid", event => {
          event.preventDefault();
          if (el === el.form?.querySelector(":invalid")) {
            trigger.focus();
            trigger.scrollIntoView({block:"center"});
            toast("Please choose a name.");
          }
        });
        return;
      }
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
  // Quick-tap pills for Original Traitors count (3/4/5/Other) and Traitors removed (2..7/Other)
  app
    .querySelectorAll<HTMLInputElement>(
      "#picks input:not([type=hidden]):is([name=count], [name=removed]):not([data-grid])",
    )
    .forEach((el) => {
      el.dataset.grid = "1";
      const presets =
        el.name === "count" ? ["3", "4", "5"] : ["2", "3", "4", "5", "6", "7"];
      const box = document.createElement("div");
      box.className = "chips numPills";
      box.setAttribute("role", "group");
      box.setAttribute(
        "aria-label",
        el.closest("label")?.firstChild?.textContent || el.name,
      );
      const custom = document.createElement("button");
      custom.type = "button";
      custom.textContent = "Other";
      let forceCustom = false;
      const sync = () => {
        const isPreset = presets.includes(el.value);
        const showInput = forceCustom || (!!el.value && !isPreset);
        el.classList.toggle("hiddenSelect", !showInput);
        box
          .querySelectorAll<HTMLButtonElement>("button[data-val]")
          .forEach((b) =>
            b.setAttribute(
              "aria-pressed",
              String(!forceCustom && b.dataset.val === el.value),
            ),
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
      "#result input:not([type=number]):not([type=checkbox]):not([data-grid])",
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
  const wager = form.querySelector<HTMLInputElement>("[name=stake]");
  const preview = document.getElementById("stakePreview");
  if (wager && preview) {
    const total = scores()[s.id].total,
      value = Math.min(+wager.max, Math.max(0, +wager.value));
    const text =
      "Wager alone · " +
      (total + value) +
      " if right, " +
      (total - value) +
      " if wrong";
    if (preview.textContent !== text) preview.textContent = text;
  }
  // Disable duplicate names within exclusive groups
  const groups: string[][] = [["last0", "last1"]];
  updateReviewPanel(form);
  const target = form.querySelector<HTMLSelectElement>("[name=target]")?.value;
  if (target && form.querySelector("[name=extra]"))
    groups.push([target, "extra"]);
  for (const names of groups) {
    const selects = names
      .map((n) => form.querySelector<HTMLSelectElement>(`[name=${n}]`))
      .filter((x): x is HTMLSelectElement => !!x);
    for (const selEl of selects) {
      const taken = new Set(
        selects
          .filter((other) => other !== selEl && other.value)
          .map((other) => other.value),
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
new MutationObserver((changes) => {
  if (
    changes.some(
      (c) =>
        !(c.target as Element).closest(
          "#countdown,#midnight,#picked,#reviewBody,#origCounter",
        ),
    )
  )
    grids();
}).observe(app, { childList: true, subtree: true });

// How to play: opened from header "?" or inline intro strip
const help = document.querySelector<HTMLDialogElement>("#guide")!;
const lessonRoot = document.getElementById("lesson")!;
const ruleBook = document.getElementById("ruleBook")!;
const switchGuide = document.getElementById("switchGuide")!;
let guestDates: Episode[] = [];
function guideEpisode() {
  const list = s.id || demo ? s.eps : guestDates;
  return list.find(e => lock(e) > now());
}
function lesson(invite: boolean) {
  const e = guideEpisode();
  return guideDeck(e, e ? esc(fmtLockTime(lock(e))) : "", s.chipRefreshEps, invite, invite || !s.id);
}
const guideTitleEl = document.getElementById("guideTitle")!;
let guideSwitchTimer: ReturnType<typeof setTimeout> | undefined;
function clearGuideAnim() {
  if (guideSwitchTimer) {
    clearTimeout(guideSwitchTimer);
    guideSwitchTimer = undefined;
  }
  lessonRoot.classList.remove("guideExit", "guideEnter");
  ruleBook.classList.remove("guideExit", "guideEnter");
  guideTitleEl.classList.remove("guideExit", "guideEnter");
}
function showReference(rules: boolean, animate = false) {
  clearGuideAnim();
  guideTitleEl.textContent = rules ? "Full rules" : "How to play";
  switchGuide.textContent = rules ? "How to play" : "Full rules";
  lessonRoot.hidden = rules;
  ruleBook.hidden = !rules;
  if (rules) {
    const e = guideEpisode();
    ruleBook.innerHTML = fullRules(s.chipRefreshEps, e ? esc(fmtLockTime(lock(e))) : "");
    ruleBook.scrollTop = 0;
  } else {
    lessonRoot.innerHTML = lesson(false);
    initStoryDecks(lessonRoot);
  }
  if (animate) {
    const target = rules ? ruleBook : lessonRoot;
    void target.offsetWidth;
    target.classList.add("guideEnter");
    guideTitleEl.classList.add("guideEnter");
  }
  help.scrollTop = 0;
}
switchGuide.onclick = () => {
  const toRules = !lessonRoot.hidden;
  if (
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ||
    guideSwitchTimer
  ) {
    showReference(toRules);
    help.querySelector<HTMLButtonElement>(".dialogClose")?.focus();
    return;
  }
  const outgoing = lessonRoot.hidden ? ruleBook : lessonRoot;
  outgoing.classList.remove("guideEnter");
  guideTitleEl.classList.remove("guideEnter");
  outgoing.classList.add("guideExit");
  guideTitleEl.classList.add("guideExit");
  guideSwitchTimer = setTimeout(() => {
    guideSwitchTimer = undefined;
    showReference(toRules, true);
    help.querySelector<HTMLButtonElement>(".dialogClose")?.focus();
  }, 130);
};
let supportsDisplayTransition: boolean | undefined;
function canTransitionDisplay() {
  if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
  if (
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  )
    return false;
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  supportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return supportsDisplayTransition;
}
function supportsTopLayerExit() {
  return (
    Boolean(window.CSS?.supports?.("overlay", "auto")) && canTransitionDisplay()
  );
}
async function closeGuide() {
  if (!help.open) return;
  if (
    !supportsTopLayerExit() &&
    !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches &&
    typeof help.getAnimations === "function"
  ) {
    help.setAttribute("data-closing", "");
    const animations = help.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 400)),
      ]);
    }
    if (!help.hasAttribute("data-closing")) return;
    help.removeAttribute("data-closing");
  }
  help.close();
}
function openGuide(rules = false) {
  help.removeAttribute("data-closing");
  if (help.open) return;
  showReference(rules);
  help.showModal();
}
document.querySelector<HTMLButtonElement>("#help")!.onclick = () => {
  if (page === "Games" && rooms?.inRoom() && app.querySelector(".trial")) return run(() => gameAction("help"));
  openGuide();
};
help.addEventListener("cancel", (e) => {
  if (supportsTopLayerExit()) return;
  e.preventDefault();
  void closeGuide();
});
help.querySelector<HTMLButtonElement>(".dialogClose")?.addEventListener(
  "click",
  (e) => {
    if (supportsTopLayerExit()) return;
    e.preventDefault();
    void closeGuide();
  },
);
const guideKey = () => "helpSeen:" + (demo ? "demo:" : "live:") + s.id;
help.onclose = () => {
  clearGuideAnim();
  help.removeAttribute("data-closing");
  if (lessonRoot.hidden) return;
  lsSet(guideKey(), "1");
  document.querySelector(".introStrip")?.remove();
};
if (!("closedBy" in HTMLDialogElement.prototype)) {
  const outside = (e: PointerEvent, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };
  let pressedOutside = false;
  help.addEventListener("pointerdown", (e) => {
    pressedOutside = outside(e, help);
  });
  help.addEventListener("pointerup", (e) => {
    if (pressedOutside && outside(e, help)) void closeGuide();
  });
}

function initStoryDecks(root: ParentNode) {
  root.querySelectorAll<HTMLElement>(".storyDeck:not([data-story-ready])").forEach((deck) => {
    deck.dataset.storyReady = "1";
    const track = deck.querySelector<HTMLElement>(".storyTrack");
    const prev = deck.querySelector<HTMLButtonElement>(".storyPrev");
    const nextBtn = deck.querySelector<HTMLButtonElement>(".storyNext");
    const dots = [...deck.querySelectorAll<HTMLButtonElement>(".storyDot")];
    const total = dots.length || 4;
    const isGuide = deck.dataset.story === "guide";
    let current = 0;
    let heightTimer: number | undefined;
    const prefersReducedMotion = () =>
      typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches;

    const transitionTrackHeight = (update: () => void) => {
      if (!isGuide || !track || prefersReducedMotion()) {
        update();
        return;
      }
      const startH = track.getBoundingClientRect().height;
      clearTimeout(heightTimer);
      track.style.transition = "none";
      track.style.height = "";
      update();
      const endH = track.getBoundingClientRect().height;
      if (Math.abs(endH - startH) < 2) {
        track.style.transition = "";
        return;
      }
      track.style.height = startH + "px";
      void track.offsetHeight;
      track.style.transition = "height 260ms cubic-bezier(0.22, 1, 0.36, 1)";
      track.style.height = endH + "px";
      const cleanup = () => {
        clearTimeout(heightTimer);
        track.style.height = "";
        track.style.transition = "";
        track.removeEventListener("transitionend", onEnd);
      };
      const onEnd = (ev: TransitionEvent) => {
        if (ev.target === track && ev.propertyName === "height") cleanup();
      };
      track.addEventListener("transitionend", onEnd);
      heightTimer = window.setTimeout(cleanup, 320);
    };

    const syncUI = (idx: number) => {
      current = Math.max(0, Math.min(total - 1, idx));
      if (prev) prev.disabled = current === 0;
      if (nextBtn) {
        const last = current === total - 1;
        nextBtn.textContent = last ? (isGuide ? "Got it" : "Take my seat") : "Next";
        nextBtn.classList.toggle("finish",last);
        deck.closest(".inviteLesson")?.classList.toggle("lastStep",last);
      }
      deck.querySelectorAll<HTMLElement>(".storySlide").forEach((slide,i) => {
        slide.inert = current !== i;
        slide.setAttribute("aria-hidden", String(current !== i));
      });
      dots.forEach((d, i) => {
        d.classList.toggle("active", i === current);
        if (i === current) d.setAttribute("aria-current", "true");
        else d.removeAttribute("aria-current");
      });
    };

    const focusSlide = () => {
      const heading=deck.querySelector<HTMLElement>('.storySlide[aria-hidden="false"] h2');
      if(!heading)return;
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      if (isGuide && track) track.scrollTop=0;
      else heading.scrollIntoView({block:"start",inline:"nearest"});
    };
    const go = (idx: number) => {
      if (!track) return;
      const clamped = Math.max(0, Math.min(total - 1, idx));
      transitionTrackHeight(() => {
        syncUI(clamped);
        track.scrollTo({
          left: clamped * track.clientWidth,
          behavior: "auto",
        });
      });
      focusSlide();
    };

    track?.addEventListener(
      "scroll",
      () => {
        if (!track.clientWidth) return;
        const idx = Math.round(track.scrollLeft / track.clientWidth);
        if (idx !== current) {
          transitionTrackHeight(() => {
            syncUI(idx);
          });
          track.scrollTop=0;
          if(track.getBoundingClientRect().top<0)focusSlide();
        }
      },
      { passive: true },
    );

    prev?.addEventListener("click", () => go(current - 1));
    nextBtn?.addEventListener("click", () => {
      if (current < total - 1) go(current + 1);
      else if (isGuide) void closeGuide();
      else {
        flow = "invite3";
        render();
        scrollTo(0, 0);
      }
    });
    dots.forEach((d, i) => d.addEventListener("click", () => go(i)));

    ([
      [".chipPreview", ".chipDesc"],
      [".gamePreview", ".gameDesc"],
    ] as const).forEach(([groupSel, descSel]) => {
      const buttons = deck.querySelectorAll<HTMLButtonElement>(`${groupSel} button`);
      const examples = deck.querySelectorAll<HTMLElement>(`${descSel} .exampleBody`);
      buttons.forEach((b, i) => (b.onclick = () => {
        buttons.forEach((button, j) => button.setAttribute("aria-pressed", String(j === i)));
        examples.forEach((example, j) => example.setAttribute("aria-hidden", String(j !== i)));
      }));
    });
    deck.querySelector<HTMLButtonElement>(".watchTrial")!.onclick = () => {
      const selected = deck.querySelector<HTMLElement>(".gamePreview [aria-pressed=true]")!;
      showTutorial(selected.dataset.tutorial as Trial);
    };
    syncUI(0);
    if(!isGuide)focusSlide();
  });
}
new MutationObserver(() => initStoryDecks(app)).observe(app, {
  childList: true,
  subtree: true,
});

// Sync aria-invalid with :user-invalid (with WeakMap fallback for older browsers)
const hasUserInvalid = CSS.supports?.("selector(:user-invalid)") ?? false;
const dirtyFields = new WeakMap<
  Element,
  { interacted: boolean; blurred: boolean }
>();
const syncFieldAria = (target: EventTarget | null, showAfterBlur = false) => {
  const el = target as
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
  if (!el?.matches?.("input, select, textarea")) return;
  if (hasUserInvalid) {
    const invalid = el.matches(":user-invalid");
    el.setAttribute("aria-invalid", invalid ? "true" : "false");
    return;
  }
  const st = dirtyFields.get(el) || { interacted: false, blurred: false };
  if (showAfterBlur) st.blurred = true;
  else st.interacted = true;
  dirtyFields.set(el, st);
  if (st.interacted && st.blurred) {
    const invalid = !el.validity.valid;
    el.classList.toggle("user-invalid-fallback", invalid);
    el.setAttribute("aria-invalid", invalid ? "true" : "false");
  }
};
app.addEventListener("blur", (e) => syncFieldAria(e.target, true), true);
app.addEventListener("input", (e) => syncFieldAria(e.target, false));
app.addEventListener("change", (e) => syncFieldAria(e.target, true), true);
app.addEventListener(
  "invalid",
  (e) => {
    const el = e.target as HTMLInputElement;
    dirtyFields.set(el, { interacted: true, blurred: true });
    if (!hasUserInvalid) el.classList.add("user-invalid-fallback");
    el.setAttribute?.("aria-invalid", "true");
  },
  true,
);

const siteHeader = document.querySelector("body > header") as HTMLElement;
if ("ResizeObserver" in window) {
  new ResizeObserver(() => {
    document.documentElement.style.setProperty("--header-h", siteHeader.offsetHeight + "px");
  }).observe(siteHeader);
}

// Hide mobile sticky header while scrolling down when scroll-state queries aren't supported
if (!CSS.supports?.("container-type", "scroll-state")) {
  const headerBar = document.querySelector("header");
  let lastY = scrollY;
  addEventListener(
    "scroll",
    () => {
      const y = Math.max(
        0,
        Math.min(scrollY, document.documentElement.scrollHeight - innerHeight),
      );
      if (y === lastY) return;
      headerBar?.classList.toggle(
        "is-hidden",
        matchMedia("(max-width: 799px)").matches &&
          y > lastY &&
          y > (headerBar?.offsetHeight || 56),
      );
      lastY = y;
    },
    { passive: true },
  );
}

// Check for a newer deployed bundle every 60s and when returning to the tab
const loadedScript =
  document
    .querySelector<HTMLScriptElement>('script[type="module"]')
    ?.getAttribute("src") || "";
let lastCheck = Date.now();
async function checkSiteUpdate(minGapMs = 30000) {
  if (document.hidden || demo || !loadedScript.includes("/assets/")) return;
  if (Date.now() - lastCheck < minGapMs) return;
  try {
    lastCheck = Date.now();
    const html = await (
      await fetch("./index.html", { cache: "no-store" })
    ).text();
    const match = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/);
    if (match && match[1] !== loadedScript) {
      const header = document.querySelector("body > header")!;
      if (!header.classList.contains("updateReady")) {
        header.classList.add("updateReady");
        const notice = document.createElement("div");
        notice.setAttribute("role", "alert");
        notice.className = "updateBanner";
        notice.innerHTML =
          '<span>New version available</span><button type="button" class="updateRefreshBtn">Refresh now</button>';
        notice
          .querySelector("button")!
          .addEventListener("click", () => location.reload());
        header.prepend(notice);
      }
    }
  } catch {}
}
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    clockTick();
    void checkSiteUpdate(30000);
  }
});
setInterval(() => void checkSiteUpdate(55000), 60000);

document.getElementById("adminBell")?.addEventListener("click", (ev) => {
  ev.stopPropagation();
  const drawer = document.getElementById("activityHistory");
  if (!drawer) return;
  if (drawer.hidden || drawer.classList.contains("isClosing")) openActivityHistory();
  else closeActivityHistory();
});
document.addEventListener("click", (ev) => {
  const drawer = document.getElementById("activityHistory");
  if (!drawer || drawer.hidden) return;
  const target = ev.target as Node | null;
  if (
    target &&
    !drawer.contains(target) &&
    !document.getElementById("adminBell")?.contains(target)
  ) {
    closeActivityHistory();
  }
});
let chartResizeTimer: any;
window.addEventListener("resize", () => {
  clearTimeout(chartResizeTimer);
  chartResizeTimer = setTimeout(() => {
    if (page === "League" && !sealed()) wireChart();
  }, 150);
});

run(async () => {
  try {
    await start();
  } catch (e) {
    render();
    throw e;
  }
});

function compressAvatarFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Unsupported image format."));
      img.onload = () => {
        const size = 96;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas unavailable."));
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
        let out = canvas.toDataURL("image/webp", 0.72);
        if (!out.startsWith("data:image/webp") || out.length > 14000) {
          out = canvas.toDataURL("image/jpeg", 0.72);
        }
        if (out.length > 15500) {
          out = canvas.toDataURL("image/jpeg", 0.52);
        }
        if (out.length > 15800) {
          return reject(new Error("Photo is too large to save."));
        }
        resolve(out);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function openAvatarDialog() {
  const existing = document.getElementById("avatarDialog");
  if (existing) existing.remove();
  const current = s.avatars?.[s.id] || "";
  let draftVal = current;
  let selectedCrest = "";
  let selectedTint: (typeof AVATAR_TINTS)[number] = "emerald";
  const cm = current.match(/^crest:([a-z]+):([a-z]+)$/);
  if (cm) {
    selectedCrest = cm[1];
    if ((AVATAR_TINTS as readonly string[]).includes(cm[2])) {
      selectedTint = cm[2] as (typeof AVATAR_TINTS)[number];
    }
  }
  let pendingPhoto = "";
  let confirmingPhoto = false;
  const d = document.createElement("dialog");
  d.id = "avatarDialog";
  d.className = "avatarDialog";
  d.setAttribute("closedby", "any");
  d.setAttribute("aria-label", "Choose your avatar");

  const paintDialog = () => {
    if (confirmingPhoto) {
      d.innerHTML =
        `<div class="dialogHead"><h3>Save this photo permanently?</h3><button type="button" class="quiet" data-av="cancelConfirm">Back</button></div>` +
        `<div class="avatarPreviewWrap avatarConfirmPreview">${avatarBadgeHtml(s.id, draftVal)}<small>${esc(cap(s.id))}</small></div>` +
        `<p class="avatarConfirmText">You can only save a photo <strong>once</strong>. After saving, you won’t be able to upload or take a different photo later.</p>` +
        `<p class="avatarPhotoNote avatarConfirmSub">You can still switch to any Traitors crest or colour anytime.</p>` +
        `<div class="avatarFooter"><button type="button" class="quiet" data-av="cancelConfirm">Go back</button><button type="button" class="primary" data-av="confirmSave">Yes, save photo</button></div>`;
      return;
    }
    const isPhoto = draftVal.startsWith("data:image/");
    d.innerHTML =
      `<div class="dialogHead"><h3>Choose your avatar</h3><button type="button" class="quiet" data-av="close">Close</button></div>` +
      `<div class="avatarPreviewWrap">${avatarBadgeHtml(s.id, draftVal)}<small>${esc(cap(s.id))}</small></div>` +
      `<div class="eyebrow">Traitors crest</div>` +
      `<div class="crestGrid">` +
      `<button type="button" class="crestBtn${!isPhoto && !selectedCrest ? " selected" : ""}" data-av="crest:"><span>${esc(s.id[0]?.toUpperCase())}</span><span>Initial</span></button>` +
      AVATAR_CRESTS.map(
        (c) =>
          `<button type="button" class="crestBtn${!isPhoto && selectedCrest === c.id ? " selected" : ""}" data-av="crest:${c.id}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${c.svg}</svg><span>${esc(c.label)}</span></button>`,
      ).join("") +
      `</div>` +
      `<div class="tintRow" role="group" aria-label="Crest colour">` +
      AVATAR_TINTS.map(
        (t) =>
          `<button type="button" class="tintDot tint-${t}${!isPhoto && selectedTint === t ? " selected" : ""}" data-av="tint:${t}" aria-label="${t}"></button>`,
      ).join("") +
      `</div>` +
      `<div class="avatarPhotoBox">` +
      (!s.avatarPhotoLocked
        ? `<input type="file" id="avatarFile" accept="image/*" hidden>` +
          `<input type="file" id="avatarCamera" accept="image/*" capture="user" hidden>` +
          `<div class="avatarPhotoActions">` +
          `<button type="button" class="avatarPillBtn" data-av="pickPhoto">${pendingPhoto ? "Choose another" : "Upload photo"}</button>` +
          `<button type="button" class="avatarPillBtn" data-av="takePhoto">${pendingPhoto ? "Retake photo" : "Take photo"}</button>` +
          `</div>` +
          `<p class="avatarPhotoNote">Photos can be saved once (you can retake before saving). Crests can be changed anytime.</p>`
        : `<p class="avatarPhotoNote">Photo already saved (one-time upload). You can still switch crests anytime.</p>`) +
      `</div>` +
      `<div class="avatarFooter"><button type="button" class="quiet" data-av="close">Cancel</button><button type="button" class="primary" data-av="save">Save avatar</button></div>`;
  };

  paintDialog();
  document.body.append(d);
  d.addEventListener("close", () => d.remove());
  d.addEventListener("click", async (ev) => {
    const t = (ev.target as HTMLElement)?.closest("[data-av]") as HTMLElement | null;
    if (!t) return;
    const act = t.dataset.av || "";
    if (act === "close") return d.close();
    if (act === "cancelConfirm") {
      confirmingPhoto = false;
      paintDialog();
      return;
    }
    if (act.startsWith("crest:")) {
      selectedCrest = act.slice(6);
      draftVal = selectedCrest ? `crest:${selectedCrest}:${selectedTint}` : "";
      paintDialog();
      return;
    }
    if (act.startsWith("tint:")) {
      selectedTint = act.slice(5) as (typeof AVATAR_TINTS)[number];
      if (!selectedCrest) selectedCrest = "owl";
      draftVal = `crest:${selectedCrest}:${selectedTint}`;
      paintDialog();
      return;
    }
    if (act === "pickPhoto" || act === "takePhoto") {
      const inp = d.querySelector(
        act === "takePhoto" ? "#avatarCamera" : "#avatarFile",
      ) as HTMLInputElement | null;
      if (!inp) return;
      inp.onchange = async () => {
        const f = inp.files?.[0];
        if (!f) return;
        try {
          pendingPhoto = await compressAvatarFile(f);
          draftVal = pendingPhoto;
          paintDialog();
        } catch (err: any) {
          toast(err?.message || "Could not process photo.");
        }
      };
      inp.click();
      return;
    }
    if (act === "save" || act === "confirmSave") {
      const isNewPhoto = draftVal.startsWith("data:image/") && draftVal !== current;
      if (isNewPhoto && s.avatarPhotoLocked) {
        return toast("Photo can only be uploaded once.");
      }
      if (isNewPhoto && act === "save") {
        confirmingPhoto = true;
        paintDialog();
        return;
      }
      const saveBtn = t as HTMLButtonElement;
      saveBtn.disabled = true;
      saveBtn.textContent = "Saving…";
      try {
        if (!demo && cloud) {
          await cloud.saveAvatar(s.id, draftVal, isNewPhoto, s.leagueId);
        }
        s.avatars = { ...(s.avatars || {}), [s.id]: draftVal };
        if (isNewPhoto) s.avatarPhotoLocked = true;
        d.close();
        render();
        toast(isNewPhoto ? "Photo avatar saved." : "Avatar updated.");
      } catch (err: any) {
        saveBtn.disabled = false;
        saveBtn.textContent = isNewPhoto ? "Yes, save photo" : "Save avatar";
        toast(err?.message || "Could not save avatar.");
      }
    }
  });
  if (typeof d.showModal === "function") d.showModal();
  else d.setAttribute("open", "");
}
