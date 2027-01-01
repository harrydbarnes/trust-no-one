import {
  mergeCastPhotos,
  OFFICIAL_CAST_NAMES,
  OFFICIAL_CAST_PHOTOS,
} from "./cast";
import { commitDates } from "./schedule";
import { initializeApp } from "firebase/app";
import {
  browserLocalPersistence,
  connectAuthEmulator,
  createUserWithEmailAndPassword,
  indexedDBLocalPersistence,
  initializeAuth,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  onSnapshot,
  collection,
  doc,
  getDoc,
  getDocs,
  getDocsFromServer,
  deleteDoc,
  setDoc,
  updateDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import {
  assignCastSeats,
  chips,
  DEFAULT_CHIP_REFRESH_EPS,
  key,
  lock,
  day,
  normalizeChipRefreshEps,
  SHIELD_KEY,
  type Episode,
  type PickRow,
} from "./engine";

const app = initializeApp(JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG));
const auth = initializeAuth(app, {
  persistence: [indexedDBLocalPersistence, browserLocalPersistence],
});
const isWebKit =
  typeof navigator !== "undefined" &&
  (/iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (/AppleWebKit/i.test(navigator.userAgent) &&
      !/Chrome|Chromium|Edg/i.test(navigator.userAgent)));
function createDb() {
  if (isWebKit) {
    return initializeFirestore(app, {
      experimentalForceLongPolling: true,
      localCache: memoryLocalCache(),
    });
  }
  try {
    return initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    return initializeFirestore(app, {
      experimentalAutoDetectLongPolling: true,
      localCache: memoryLocalCache(),
    });
  }
}
const db = createDb();
if (import.meta.env.DEV && import.meta.env.VITE_EMULATORS === "1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

const ref = (p: string) => doc(db, p);
const read = async (p: string) => (await getDoc(ref(p))).data();
async function list(p: string) {
  return Object.fromEntries(
    (await getDocs(collection(db, p))).docs.map((x) => [x.id, x.data()]),
  );
}
const scope = (leagueId: string, path: string) =>
  leagueId ? "leagues/" + leagueId + "/" + path : path;

export type InviteMeta = {
  leagueId: string;
  leagueName: string;
  hostName: string;
  playerCount: number;
  names: Record<string, any>;
};

export const directory = (code: string) => list("doors/" + code + "/names");

export async function inviteMeta(code: string): Promise<InviteMeta> {
  const [door, names] = await Promise.all([
    read("doors/" + code).catch(() => undefined),
    directory(code),
  ]);
  return {
    leagueId: door?.leagueId || "",
    leagueName: door?.leagueName || "Trust No One",
    hostName: door?.hostName || "",
    playerCount: Object.keys(names).length,
    names,
  };
}

export const logout = () => signOut(auth);

function generateRecoveryCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const raw = Array.from(bytes, (b) => chars[b % chars.length]).join("");
  return [
    raw.slice(0, 4),
    raw.slice(4, 8),
    raw.slice(8, 12),
    raw.slice(12, 16),
  ].join("-");
}

export function normalizeRecoveryCode(code: string) {
  return code.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
}

async function digest(v: string) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(v.trim().toLowerCase()),
      ),
    ),
  ).join("-");
}

export async function recoveryDigest(code: string) {
  const normalized = normalizeRecoveryCode(code);
  const buf = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode("tno-recovery:" + normalized),
  );
  return Array.from(new Uint8Array(buf), (b) =>
    b.toString(16).padStart(2, "0"),
  ).join("");
}

async function credential(pin: string, token: string) {
  if (!/^[0-9]{4,6}$/.test(pin)) throw Error("Use 4 to 6 digits.");
  const bytes = new TextEncoder();
  const k = await crypto.subtle.importKey(
    "raw",
    bytes.encode(pin),
    "PBKDF2",
    false,
    ["deriveBits"],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      salt: bytes.encode("trust-no-one:" + token),
      iterations: 310000,
      hash: "SHA-256",
    },
    k,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}

const leagueKey = (leagueId: string) => leagueId || "legacy";

type LeagueEntry = {
  leagueId: string;
  id: string;
  code: string;
  name?: string;
};

function readLeaguesMap(
  acc: any,
): Record<string, { id: string; code: string; name?: string }> {
  const out: Record<string, { id: string; code: string; name?: string }> = {};
  if (
    acc?.leagues &&
    typeof acc.leagues === "object" &&
    !Array.isArray(acc.leagues)
  ) {
    for (const [k, v] of Object.entries<any>(acc.leagues)) {
      if (typeof v === "string") {
        out[k] = {
          id: v,
          code: k === (acc.leagueId || "legacy") ? acc.code || "" : "",
        };
      } else if (v && typeof v === "object" && typeof v.id === "string") {
        out[k] = {
          id: v.id,
          code: typeof v.code === "string" ? v.code : "",
          ...(typeof v.name === "string" && v.name ? { name: v.name } : {}),
        };
      }
    }
  } else if (Array.isArray(acc?.leagues)) {
    for (const v of acc.leagues) {
      if (v && typeof v.id === "string") {
        out[leagueKey(v.leagueId || "")] = {
          id: v.id,
          code: typeof v.code === "string" ? v.code : "",
          ...(typeof v.name === "string" && v.name ? { name: v.name } : {}),
        };
      }
    }
  } else if (acc?.id) {
    out[leagueKey(acc.leagueId || "")] = {
      id: acc.id,
      code: acc.code || "",
    };
  }
  return out;
}

function listLeaguesFromMap(acc: any): LeagueEntry[] {
  return Object.entries(readLeaguesMap(acc)).map(([k, v]) => ({
    leagueId: k === "legacy" ? "" : k,
    id: v.id,
    code: v.code,
    ...(v.name ? { name: v.name } : {}),
  }));
}

export const playerKey = () => auth.currentUser?.uid || "";
const rounds = new Map<string, any>();
export const signedIn = () => !!auth.currentUser;

async function existingAuthDoor(
  existingAccount: any,
): Promise<{ login: string; version: number } | null> {
  const emailToken = auth.currentUser?.email?.split("@")[0] || "";
  if (!emailToken || !/^[a-f0-9-]{36}$/i.test(emailToken)) return null;
  let version = 2;
  let doorCode = existingAccount?.code || "";
  if (existingAccount?.leagueId) {
    const liveLeague = await read(
      "leagues/" + existingAccount.leagueId,
    ).catch(() => undefined);
    if (liveLeague?.code) doorCode = liveLeague.code;
  }
  if (doorCode && existingAccount?.id) {
    const door = await read(
      "doors/" + doorCode + "/names/" + existingAccount.id,
    ).catch(() => undefined);
    if (door?.version === 1 || door?.version === 2) version = door.version;
    else if (door && !("version" in door)) version = 1;
  }
  return { login: emailToken, version };
}

export async function createLeague(
  leagueName: string,
  playerId: string,
  pin: string,
) {
  const cleanName = leagueName.trim().slice(0, 60);
  if (!cleanName) throw Error("Enter a league name.");
  const id = playerId.toLowerCase();
  if (!/^[a-z0-9_-]{1,20}$/.test(id))
    throw Error("Use letters, numbers, dash or underscore.");

  const leagueId =
    "l_" +
    Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("");
  const code = crypto.randomUUID();
  const recoveryCode = generateRecoveryCode();
  const recoveryHash = await recoveryDigest(recoveryCode);

  let uid = auth.currentUser?.uid;
  let token: string = crypto.randomUUID();
  let version = 2;
  let existingAccount: any = null;
  if (uid) {
    existingAccount = await read("accounts/" + uid).catch(() => null);
  }
  if (!uid || !existingAccount) {
    const user = (
      await createUserWithEmailAndPassword(
        auth,
        token + "@trust.invalid",
        await credential(pin, token),
      )
    ).user;
    uid = user.uid;
  } else {
    const doorCred = await existingAuthDoor(existingAccount);
    if (doorCred) {
      token = doorCred.login;
      version = doorCred.version;
    }
  }

  const nextLeagues = readLeaguesMap(existingAccount);
  nextLeagues[leagueKey(leagueId)] = { id, code, name: cleanName };

  const w = writeBatch(db);
  w.set(ref("leagues/" + leagueId), {
    name: cleanName,
    code,
    hostUid: uid,
    hostName: id,
    created: serverTimestamp(),
  });
  w.set(ref("leagues/" + leagueId + "/hosts/" + uid), {
    name: id,
    added: serverTimestamp(),
  });
  w.set(ref("leagues/" + leagueId + "/players/" + id), {
    uid,
    seen: 0,
    joined: serverTimestamp(),
  });
  w.set(ref("doors/" + code), {
    leagueId,
    leagueName: cleanName,
    hostName: id,
  });
  w.set(ref("doors/" + code + "/names/" + id), {
    login: token,
    name: id,
    version,
    recoveryHash,
  });
  w.set(ref("accounts/" + uid), {
    id,
    code,
    leagueId,
    leagues: nextLeagues,
  });
  try {
    await w.commit();
  } catch (e) {
    if (!existingAccount) await logout();
    throw e;
  }
  return { leagueId, code, recoveryCode };
}

export async function login(
  id: string,
  pin: string,
  code: string,
  existing?: any,
  reset = "",
  leagueId = "",
  recoveryCode = "",
  leagueName = "",
): Promise<{ recoveryCode?: string }> {
  if (existing && !reset && !recoveryCode) {
    const email = existing.login + "@trust.invalid";
    await signInWithEmailAndPassword(
      auth,
      email,
      existing.version === 2 ? await credential(pin, existing.login) : pin,
    );
    const uid = auth.currentUser?.uid;
    if (uid) {
      const acc = await read("accounts/" + uid).catch(() => null);
      if (acc && ((acc.leagueId || "") !== leagueId || acc.id !== id)) {
        const nextLeagues = readLeaguesMap(acc);
        const entryName =
          leagueName && leagueName !== "Trust No One"
            ? leagueName
            : !leagueId
              ? "Trust No One"
              : nextLeagues[leagueKey(leagueId)]?.name || "";
        nextLeagues[leagueKey(leagueId)] = {
          id,
          code,
          ...(entryName ? { name: entryName } : {}),
        };
        await updateDoc(ref("accounts/" + uid), {
          leagueId,
          id,
          code,
          leagues: nextLeagues,
        }).catch(() => {});
      }
    }
    return {};
  }
  let token: string = crypto.randomUUID();
  let version = 2;
  const newRecoveryCode = generateRecoveryCode();
  const recoveryHash = await recoveryDigest(newRecoveryCode);
  const recoveryCheck = recoveryCode
    ? normalizeRecoveryCode(recoveryCode)
    : "";

  let uid = auth.currentUser?.uid;
  let existingAccount: any = null;
  if (uid && !reset) {
    existingAccount = await read("accounts/" + uid).catch(() => null);
  }
  let doorCred: { login: string; version: number } | null = null;
  let reuseAuth = false;
  if (existingAccount && !reset) {
    if (!recoveryCheck) {
      reuseAuth = true;
      doorCred = await existingAuthDoor(existingAccount);
    } else if ((existingAccount.leagueId || "") !== leagueId) {
      const candidate = await existingAuthDoor(existingAccount);
      if (candidate && candidate.login !== existing?.login) {
        reuseAuth = true;
        doorCred = candidate;
      }
    }
  }
  if (!reuseAuth) {
    const user = (
      await createUserWithEmailAndPassword(
        auth,
        token + "@trust.invalid",
        await credential(pin, token),
      )
    ).user;
    uid = user.uid;
    existingAccount = null;
  } else if (doorCred) {
    token = doorCred.login;
    version = doorCred.version;
  }

  const nextLeagues = readLeaguesMap(existingAccount);
  const entryName =
    leagueName && leagueName !== "Trust No One"
      ? leagueName
      : !leagueId
        ? "Trust No One"
        : "";
  nextLeagues[leagueKey(leagueId)] = {
    id,
    code,
    ...(entryName ? { name: entryName } : {}),
  };

  const w = writeBatch(db);
  const accData: any = {
    id,
    code,
    leagueId,
    leagues: nextLeagues,
    ...(reset ? { reset } : {}),
    ...(recoveryCheck ? { recovery: recoveryCheck } : {}),
  };
  w.set(ref("accounts/" + uid), accData);
  w.set(ref("doors/" + code + "/names/" + id), {
    login: token,
    name: id,
    version,
    recoveryHash,
  });
  const playerPath = scope(leagueId, "players/" + id);
  if (reset || recoveryCheck) w.update(ref(playerPath), { uid });
  else w.set(ref(playerPath), { uid, seen: 0, joined: serverTimestamp() });
  try {
    await w.commit();
  } catch (e) {
    if (!reuseAuth) await logout();
    if (reset)
      throw Error(
        "Recovery link expired or already used. Ask your host for another.",
      );
    if (recoveryCheck)
      throw Error("Recovery code did not match. Check the code and try again.");
    throw e;
  }
  return { recoveryCode: newRecoveryCode };
}

export async function switchLeague(leagueId: string) {
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const acc = await read("accounts/" + uid);
  if (!acc) return false;
  const map = readLeaguesMap(acc);
  const lk = leagueKey(leagueId);
  const found = map[lk];
  if (!found) return false;
  let freshCode = found.code;
  if (leagueId) {
    const liveLeague = await read("leagues/" + leagueId).catch(() => undefined);
    if (liveLeague?.code) freshCode = liveLeague.code;
  }
  const nextLeagues = { ...map, [lk]: { ...found, code: freshCode } };
  await updateDoc(ref("accounts/" + uid), {
    leagueId: leagueId || "",
    id: found.id,
    code: freshCode,
    leagues: nextLeagues,
  });
  return true;
}

export async function recovery(code: string, id: string, leagueId = "") {
  const uid = (await read(scope(leagueId, "players/" + id)))?.uid;
  if (!uid || uid === auth.currentUser?.uid)
    throw Error("Select an active player.");
  const token = crypto.randomUUID();
  await put(scope(leagueId, "resets/" + id), {
    token,
    uid,
    code,
    expires: Timestamp.fromMillis(Date.now() + 1800000),
  });
  return (
    location.origin + location.pathname + "#" + code + "." + id + "." + token
  );
}

let historyGen = 0;

export async function load(target: any, onHistoryReady?: () => void) {
  const s: any = { ...target };
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  let acc = await read("accounts/" + uid);
  let id = acc?.id;
  if (!id) {
    await logout();
    return false;
  }
  let leagueId: string = acc?.leagueId || "";
  const loadLeagueBatch = (lid: string) =>
    Promise.all([
      list(scope(lid, "players")).catch((err) => {
        if (err.code !== "permission-denied") throw err;
        return {} as Record<string, any>;
      }),
      list("episodes"),
      read("config/cast"),
      read("config/settings").catch(() => undefined),
      lid ? Promise.resolve(undefined) : read("config/private"),
      read("admins/" + uid).catch(() => undefined),
      lid
        ? read("leagues/" + lid).catch((err) => {
            if (err.code !== "permission-denied") throw err;
            return undefined;
          })
        : Promise.resolve(undefined),
      lid
        ? read("leagues/" + lid + "/hosts/" + uid).catch((err) => {
            if (err.code !== "permission-denied") throw err;
            return undefined;
          })
        : Promise.resolve(undefined),
      list(scope(lid, "catchup")).catch(() => ({} as Record<string, any>)),
    ]);
  let [members, eps, cast, settings, cfg, seriesAdmin, leagueDoc, hostDoc, catchUpDocs] =
    await loadLeagueBatch(leagueId);
  if (members[id]?.uid !== uid) {
    // Try falling back to another active league on this account before signing out.
    const map = readLeaguesMap(acc);
    let switched = false;
    for (const [lk, entry] of Object.entries(map)) {
      const altId = lk === "legacy" ? "" : lk;
      if (altId === leagueId) continue;
      const altMine = await read(scope(altId, "players/" + entry.id)).catch(
        () => undefined,
      );
      if (altMine?.uid === uid) {
        let freshCode = entry.code;
        if (altId) {
          const liveLeague = await read("leagues/" + altId).catch(
            () => undefined,
          );
          if (liveLeague?.code) freshCode = liveLeague.code;
        }
        const nextLeagues = { ...map, [lk]: { ...entry, code: freshCode } };
        await updateDoc(ref("accounts/" + uid), {
          leagueId: altId,
          id: entry.id,
          code: freshCode,
          leagues: nextLeagues,
        }).catch(() => {});
        acc = {
          ...acc,
          leagueId: altId,
          id: entry.id,
          code: freshCode,
          leagues: nextLeagues,
        };
        leagueId = altId;
        id = entry.id;
        switched = true;
        break;
      }
    }
    if (!switched) {
      await logout();
      return false;
    }
    [members, eps, cast, settings, cfg, seriesAdmin, leagueDoc, hostDoc, catchUpDocs] =
      await loadLeagueBatch(leagueId);
  }
  const approvals: Record<string, Record<string, boolean>> = {};
  for (const row of Object.values<any>(catchUpDocs || {})) {
    if (row?.approved && row.ep && row.player) {
      (approvals[row.ep] ??= {})[row.player] = true;
    }
  }
  if (members[id]?.uid !== uid) {
    await logout();
    return false;
  }
  let seen = members[id].seen;
  answers = [];
  s.readyEpisode = "";
  const isSeriesAdmin = !!seriesAdmin;
  const isHost = isSeriesAdmin || !!hostDoc || leagueDoc?.hostUid === uid;
  const submitted: Record<string, string> = {};
  const chipSubmitted: Record<string, string> = {};
  for (const [pid, pdata] of Object.entries<any>(members)) {
    if (pdata.uid !== null && pdata.submittedEp)
      submitted[pid] = pdata.submittedEp;
    if (pdata.uid !== null && pdata.chipEp)
      chipSubmitted[pid] = pdata.chipEp;
  }
  const myLeagues = listLeaguesFromMap(acc);
  let castNames: string[] = cast?.names || [];
  let castSeats: string[] = cast?.seats || [];
  let castPhotos: Record<string, string> = mergeCastPhotos(castNames, cast?.photos);
  if (isSeriesAdmin && !castNames.length) {
    castNames = [...OFFICIAL_CAST_NAMES];
    castSeats = assignCastSeats(castNames, []);
    castPhotos = { ...OFFICIAL_CAST_PHOTOS };
    await setDoc(ref("config/cast"), {
      names: castNames,
      seats: castSeats,
      photos: castPhotos,
    }).catch(() => {});
  }

  Object.assign(s, {
    id,
    seen,
    leagueId,
    leagueName: leagueDoc?.name || "Trust No One",
    hostName: leagueDoc?.hostName || "",
    isHost,
    isSeriesAdmin,
    admin: isHost || isSeriesAdmin,
    myLeagues,
    submitted,
    chipSubmitted,
    code: leagueId ? leagueDoc?.code || acc?.code || "" : cfg?.code || "",
    cast: castNames,
    castSeats,
    castPhotos,
    chipRefreshEps: normalizeChipRefreshEps(settings?.chipRefreshEps),
    honourCatchUp: !!(leagueId
      ? leagueDoc?.honourCatchUp
      : cfg?.honourCatchUp),
    approvals,
    avatars: Object.fromEntries(
      Object.entries(members)
        .filter(([, m]: any) => typeof m.avatar === "string" && m.avatar)
        .map(([k, m]: any) => [k, m.avatar as string]),
    ),
    avatarPhotoLocked: !!members[id]?.avatarPhotoLocked,
    players: Object.keys(members).filter((i) => members[i].uid !== null),
    late: Object.keys(members).filter(
      (i) =>
        (members[i].joined?.toMillis?.() ?? 0) >=
        (eps["1"] ? lock(eps["1"] as Episode) : Date.UTC(2027, 0, 1, 20)),
    ),
    eps: Object.values(eps).sort((a, b) => +a.id - +b.id),
    ps: {},
    rs: {},
    games: [],
  });
  await Promise.all(
    s.eps.map(async (e: Episode) => {
      let path = scope(leagueId, "episodes/" + e.id);
      if (+e.id <= seen) {
        const cache = [uid, leagueId, e.id].join(":");
        const clone = (v: any) =>
          typeof structuredClone === "function"
            ? structuredClone(v)
            : JSON.parse(JSON.stringify(v));
        const [result, ps] = await Promise.all([
          read("results/" + e.id),
          rounds.has(cache)
            ? clone(rounds.get(cache))
            : list(path + "/picks"),
        ]);
        if (!rounds.has(cache)) rounds.set(cache, clone(ps));
        if (result) {
          s.rs[e.id] = result;
          const secretKey = cache + ":hidden";
          const hidden =
            rounds.get(secretKey) || (await list(path + "/hidden"));
          rounds.set(secretKey, hidden);
          for (let i in ps) {
            const h = hidden[i];
            if (h?.active) {
              ps[i].chip = chips[4];
              ps[i].rival = h.target || "";
            }
            if (h?.shield) ps[i].personalShield = true;
          }
        }
        s.ps[e.id] = ps;
      } else if (+e.id === seen + 1) {
        if (lock(e) <= Date.now()) {
          const check = await read("checks/" + e.id);
          if (check) s.readyEpisode = e.id;
          answers = check?.answers || [];
        }
        let p = await read(path + "/picks/" + id);
        if (p) {
          const h = await read(path + "/hidden/" + id);
          if (h?.active) {
            p.chip = chips[4];
            p.rival = h.target || "";
          }
          if (h?.shield) p.personalShield = true;
          s.ps[e.id] = { [id]: p };
        }
      }
    }),
  );
  // Load cached archive days + today immediately; fetch uncached past days in the background.
  const start = Math.min(Date.now(), Date.UTC(2026, 11, 23));
  const todayStr = day(Date.now());
  const finalDate = s.eps.find((e: Episode) => e.final)?.date;
  const totalDays = Math.max(
    1,
    Math.min(70, Math.floor((Date.now() - start) / 86400000) + 1),
  );
  const allDates: string[] = [];
  for (let n = 0; n < totalDays; n++) {
    const d = day(start + n * 86400000);
    if (!finalDate || d <= finalDate) allDates.push(d);
  }
  const cacheKeyFor = (d: string) =>
    "archive:" +
    app.options.projectId +
    ":" +
    (leagueId || "default") +
    ":" +
    d;
  const uncachedPast: string[] = [];
  for (const d of allDates) {
    if (d === todayStr) continue;
    let cachedRows: string | null = null;
    try {
      cachedRows = localStorage.getItem(cacheKeyFor(d));
    } catch {}
    if (cachedRows) {
      try {
        s.games.push(...JSON.parse(cachedRows));
      } catch {
        uncachedPast.push(d);
      }
    } else {
      uncachedPast.push(d);
    }
  }
  if (allDates.includes(todayStr)) {
    const snap = await getDocs(
      collection(db, scope(leagueId, "games/" + todayStr + "/scores")),
    );
    s.games.push(...snap.docs.map((d) => d.data()));
  }
  Object.assign(target, s);
  if (uncachedPast.length) {
    const gen = ++historyGen;
    void Promise.all(
      uncachedPast.map(async (date) => {
        try {
          const snap = await getDocs(
            collection(db, scope(leagueId, "games/" + date + "/scores")),
          );
          const rows = snap.docs.map((d) => d.data());
          if (date < day(Date.now()) && !snap.metadata.fromCache) {
            try {
              localStorage.setItem(cacheKeyFor(date), JSON.stringify(rows));
            } catch {}
          }
          return { date, rows };
        } catch {
          return { date, rows: [] as any[] };
        }
      }),
    ).then((fetched) => {
      if (gen !== historyGen || target.id !== id || (target.leagueId || "") !== leagueId)
        return;
      const fetchedDates = new Set(fetched.map((f) => f.date));
      const added = fetched.flatMap((f) => f.rows);
      if (!added.length) return;
      target.games = [
        ...(target.games || []).filter((g: any) => !fetchedDates.has(g.date)),
        ...added,
      ];
      onHistoryReady?.();
    });
  }
  return true;
}

export async function save(
  e: Episode,
  i: string,
  p: PickRow,
  old?: PickRow,
  leagueId = "",
  refreshEps: number[] = DEFAULT_CHIP_REFRESH_EPS,
  catchUp = false,
) {
  let w = writeBatch(db),
    prefix = scope(leagueId, "episodes/" + e.id),
    chip = e.final || catchUp ? "" : p.chip,
    rival = e.final || catchUp ? "" : p.rival,
    shield = e.final || catchUp ? false : !!p.personalShield,
    hidden = chip === chips[4],
    ledger = scope(leagueId, "players/" + i + "/chips/");
  let token = chip && !hidden ? key(e, chip, refreshEps) : "";
  const { personalShield: _omitShield, catchUp: _omitCatchUp, ...pickDoc } = p;
  w.set(ref(prefix + "/picks/" + i), {
    ...pickDoc,
    chip: hidden ? "" : chip,
    rival: hidden ? "" : rival,
    token,
    ...(catchUp ? { catchUp: true } : {}),
  });
  w.set(ref(prefix + "/hidden/" + i), {
    active: hidden,
    target: hidden ? rival : "",
    shield,
  });
  w.update(ref(scope(leagueId, "players/" + i)), {
    submittedEp: e.id,
    chipEp: chip ? e.id : "",
  });
  if (!catchUp) {
    if (old?.chip && old.chip !== chip)
      w.delete(ref(ledger + key(e, old.chip, refreshEps)));
    if (chip) w.set(ref(ledger + key(e, chip, refreshEps)), { e: e.id });
    if (old?.personalShield && !shield) w.delete(ref(ledger + SHIELD_KEY));
    if (shield) w.set(ref(ledger + SHIELD_KEY), { e: e.id });
  }
  await w.commit();
}

export const setHonourCatchUp = (enabled: boolean, leagueId = "") =>
  updateDoc(ref(leagueId ? "leagues/" + leagueId : "config/private"), {
    honourCatchUp: enabled,
  });

export const setCatchUpApproval = (
  epId: string,
  playerId: string,
  approved: boolean,
  leagueId = "",
) => {
  const path = scope(leagueId, "catchup/" + epId + "_" + playerId);
  return approved
    ? setDoc(ref(path), { ep: epId, player: playerId, approved: true })
    : deleteDoc(ref(path));
};

export const seen = (id: string, n: number, leagueId = "") =>
  updateDoc(ref(scope(leagueId, "players/" + id)), { seen: n });

export const saveAvatar = (
  id: string,
  avatar: string,
  lockPhoto = false,
  leagueId = "",
) =>
  updateDoc(
    ref(scope(leagueId, "players/" + id)),
    lockPhoto ? { avatar, avatarPhotoLocked: true } : { avatar },
  );

export const put = (path: string, data: any) => setDoc(ref(path), data);

export const saveSettings = (chipRefreshEps: number[]) =>
  put("config/settings", {
    chipRefreshEps: normalizeChipRefreshEps(chipRefreshEps),
  });

export const logTrial = (row: import("./trialStats").Metric, leagueId:string) =>
  put(scope(leagueId, "games/"+row.date+"/trialEvents/"+row.id+"_"+row.game+"_"+row.event), row);
export async function readTrials(date:string,leagueId:string){
 const path=scope(leagueId,"games/"+date+"/");
 const [starts,events,scores]=await Promise.all(["trialStarts","trialEvents","scores"].map(k=>getDocs(collection(db,path+k))));
 return {events:[...starts.docs.map(d=>({...d.data(),event:"start"})),...events.docs.map(d=>d.data())] as import("./trialStats").Metric[],scores:scores.docs.map(d=>d.data() as {date:string,id:string,game:string,points:number})}
}
export const recordStart = (date: string, id: string, game: string, leagueId: string) =>
  put(scope(leagueId, "games/" + date + "/trialStarts/" + id + "_" + game), { date, id, game });

export const saveGameScore = (
  date: string,
  id: string,
  game: string,
  row: any,
  leagueId = "",
) => put(scope(leagueId, "games/" + date + "/scores/" + id + "_" + game), row);

export async function inviteDeadlines(): Promise<Episode[]> {
  const snap = await getDocsFromServer(collection(db,"inviteDeadlines"));
  return snap.docs.map(d=>({
    id:d.id, lock:d.data().lock, date:day(d.data().lock.toMillis()), final:false, closed:false
  })).sort((a,b)=>lock(a)-lock(b));
}
export const schedule = (e: Episode) => {
  const cleanNote = (e.note || "").trim().slice(0, 280);
  const { note: _drop, ...rest } = e;
  const batch = writeBatch(db);
  batch.set(ref("inviteDeadlines/" + e.id), { lock: Timestamp.fromMillis(lock(e)) });
  batch.set(ref("episodes/" + e.id), {
    ...rest,
    lock: Timestamp.fromMillis(lock(e)),
    ...(cleanNote ? { note: cleanNote } : {}),
  });
  return batch.commit();
};

export async function rotate(
  code: string,
  nextCode: string,
  leagueId = "",
  leagueName = "",
  hostName = "",
) {
  let w = writeBatch(db),
    names = await directory(code);
  for (let i in names) {
    w.set(ref("doors/" + nextCode + "/names/" + i), names[i]);
    w.delete(ref("doors/" + code + "/names/" + i));
  }
  if (leagueId) {
    w.update(ref("leagues/" + leagueId), { code: nextCode });
    w.set(ref("doors/" + nextCode), { leagueId, leagueName, hostName });
    w.delete(ref("doors/" + code));
  } else {
    w.set(ref("config/private"), { code: nextCode });
  }
  await w.commit();
}

export async function removePlayer(code: string, id: string, leagueId = "") {
  let w = writeBatch(db);
  w.update(ref(scope(leagueId, "players/" + id)), { uid: null });
  let r = ref("doors/" + code + "/names/" + id);
  w.delete(r);
  await w.commit();
}

let answers: string[] = [];
export async function check(e: string, name: string) {
  return answers.includes(await digest(e + "|" + name));
}
export async function publish(e: string, r: import("./engine").Result) {
  let batch = writeBatch(db);
  batch.set(ref("results/" + e), r);
  const departed = [...r.ban, ...r.kill, ...r.departed];
  const tokens = [
    ...new Set(
      departed.flatMap((x) => {
        const first = x.trim().split(/\s+/)[0];
        return first && first.toLowerCase() !== x.trim().toLowerCase()
          ? [x, first]
          : [x];
      }),
    ),
  ];
  batch.set(ref("checks/" + e), {
    answers: await Promise.all(tokens.map((x) => digest(e + "|" + x))),
  });
  await batch.commit();
}

// Subscribe only to the schedule, public roster, today's games and the viewer's watched results.
let stops: Array<() => void> = [],
  signature = "";
export function observe(
  s: any,
  changed: () => void,
  scores: (rows: any[]) => void,
  offline: () => void,
  roster: (submitted: Record<string, string>, players: string[]) => void,
  onSync?: () => void,
) {
  const today = day(Date.now());
  const leagueId: string = s.leagueId || "";
  const upcoming = s.eps[s.seen];
  const lockedId = upcoming && lock(upcoming) <= Date.now() ? upcoming.id : "";
  const next = [s.id, leagueId, s.seen, today, s.eps.length, lockedId].join(":");
  if (signature === next) return;
  stops.forEach((stop) => stop());
  stops = [];
  signature = next;
  if (!s.id) return;
  const options = { includeMetadataChanges: true };
  const compare = (initial: any) => {
    let previous = JSON.stringify(initial);
    return (data: any) => {
      const value = JSON.stringify(data);
      if (value !== previous) {
        previous = value;
        changed();
      }
    };
  };
  const sorted = (eps: any[]) =>
    eps
      .map((ep) => [
        ep.id,
        ep.date,
        ep.final,
        ep.closed,
        !!ep.noBan,
        lock(ep),
        ep.note || "",
      ])
      .sort();
  const dates = compare(sorted(s.eps)),
    people = compare(s.players.slice().sort());
  stops.push(
    onSnapshot(
      collection(db, "episodes"),
      options,
      (x) => {
        if (!x.metadata.fromCache && !x.metadata.hasPendingWrites) {
          onSync?.();
          dates(sorted(x.docs.map((d) => d.data())));
        }
      },
      offline,
    ),
  );
  stops.push(
    onSnapshot(
      collection(db, scope(leagueId, "players")),
      options,
      (x) => {
        if (!x.metadata.fromCache && !x.metadata.hasPendingWrites) {
          onSync?.();
          const active = x.docs.filter((d) => d.data().uid !== null);
          roster(
            Object.fromEntries(
              active.map((d) => [d.id, d.data().submittedEp || ""]),
            ),
            active.map((d) => d.id),
          );
          people(
            x.docs
              .filter((d) => d.data().uid !== null)
              .map((d) => d.id)
              .sort(),
          );
        }
      },
      offline,
    ),
  );
  // Before unlock, watch only the public verification document. A published
  // episode with no departures still has a document with an empty answers array.
  if (lockedId) {
    const checkPublished = compare(s.readyEpisode === lockedId);
    stops.push(onSnapshot(ref("checks/" + lockedId), options, snapshot => {
      if (!snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites)
        checkPublished(snapshot.exists());
    }, offline));
  }
  const watchedPaths = [
    "config/cast",
    "config/settings",
    leagueId ? "leagues/" + leagueId : "config/private",
    ...s.eps.slice(0, s.seen).map((e: Episode) => "results/" + e.id),
  ];
  for (const name of watchedPaths) {
    const checkVal = compare(
      name === "config/cast"
        ? s.cast
        : name === "config/settings"
          ? normalizeChipRefreshEps(s.chipRefreshEps)
          : name === "config/private" || name === "leagues/" + leagueId
            ? [s.code, !!s.honourCatchUp]
            : s.rs[name.split("/")[1]],
    );
    stops.push(
      onSnapshot(
        ref(name),
        options,
        (x) => {
          if (!x.metadata.fromCache && !x.metadata.hasPendingWrites) {
            onSync?.();
            checkVal(
              name === "config/cast"
                ? x.data()?.names || []
                : name === "config/settings"
                  ? normalizeChipRefreshEps(x.data()?.chipRefreshEps)
                  : name === "config/private" || name === "leagues/" + leagueId
                    ? [x.data()?.code || "", !!x.data()?.honourCatchUp]
                    : x.data(),
            );
          }
        },
        name === "config/settings" ? () => {} : offline,
      ),
    );
  }
  const initialApprovals = Object.entries<Record<string, boolean>>(
    s.approvals || {},
  )
    .flatMap(([epId, map]) =>
      Object.entries(map)
        .filter(([, v]) => v)
        .map(([pid]) => epId + "_" + pid),
    )
    .sort();
  const checkApprovals = compare(initialApprovals);
  stops.push(
    onSnapshot(
      collection(db, scope(leagueId, "catchup")),
      options,
      (x) => {
        if (!x.metadata.fromCache && !x.metadata.hasPendingWrites) {
          onSync?.();
          const ids = x.docs
            .filter((d) => d.data().approved)
            .map((d) => `${d.data().ep}_${d.data().player}`)
            .sort();
          checkApprovals(ids);
        }
      },
      () => {},
    ),
  );
  stops.push(
    onSnapshot(
      collection(db, scope(leagueId, "games/" + today + "/scores")),
      options,
      (x) => {
        if (!x.metadata.hasPendingWrites && !x.metadata.fromCache) {
          onSync?.();
          scores(x.docs.map((d) => d.data()));
        }
      },
      offline,
    ),
  );
}

// Scores are immutable. Fill missing copies only for the same signed-in account.
export async function shareResult(s: any, row: any) {
  const others = s.myLeagues.filter(
    (l: LeagueEntry) => l.leagueId !== s.leagueId,
  );
  const writes = await Promise.allSettled(
    others.map(async (l: LeagueEntry) => {
      const path = scope(
        l.leagueId,
        "games/" + row.date + "/scores/" + l.id + "_" + row.game,
      );
      if (!(await read(path))) await put(path, { ...row, id: l.id });
    }),
  );
  return writes.every((w) => w.status === "fulfilled");
}

// A league joined later in the day inherits completed trials for this account.
export async function copyToday(s: any, date: string) {
  const missing = ["TraitorTile", "Breakfast", "Spot", "ChestHunt"].filter(
    (game) =>
      !s.games.some(
        (r: any) => r.id === s.id && r.date === date && r.game === game,
      ),
  );
  const copies: any[] = [];
  if (!missing.length) return copies;
  for (const league of s.myLeagues as LeagueEntry[]) {
    if (league.leagueId === s.leagueId) continue;
    await Promise.all(
      missing
        .filter((game) => !copies.some((r) => r.game === game))
        .map(async (game) => {
          const score = await read(
            scope(
              league.leagueId,
              "games/" + date + "/scores/" + league.id + "_" + game,
            ),
          );
          if (!score) return;
          const row = { id: s.id, game, date, points: score.points };
          await saveGameScore(date, s.id, game, row, s.leagueId);
          copies.push(row);
        }),
    );
  }
  return copies;
}

export const appendDates = (
  existing: Episode[],
  rows: Episode[],
  manual = false,
) => commitDates(db, existing, rows, manual);
