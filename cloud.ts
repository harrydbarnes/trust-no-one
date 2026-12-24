import { initializeApp } from "firebase/app";
import {
  connectAuthEmulator,
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  onSnapshot,
  collection,
  doc,
  getDoc,
  getDocs,
  setDoc,
  updateDoc,
  writeBatch,
  serverTimestamp,
  Timestamp,
} from "firebase/firestore";
import { chips, key, lock, day, type Episode, type PickRow } from "./engine";
const app = initializeApp(JSON.parse(import.meta.env.VITE_FIREBASE_CONFIG));
const auth = getAuth(app),
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager(),
    }),
  });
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
export const directory = (code: string) => list("doors/" + code + "/names");
export const logout = () => signOut(auth);
async function credential(pin: string, token: string) {
  if (!/^[0-9]{4,6}$/.test(pin)) throw Error("Use 4 to 6 digits.");
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey(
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
    key,
    256,
  );
  return btoa(String.fromCharCode(...new Uint8Array(bits)));
}
export async function login(
  id: string,
  pin: string,
  code: string,
  existing?: any,
  reset = "",
) {
  if (existing && !reset) {
    const email = existing.login + "@trust.invalid";
    return signInWithEmailAndPassword(
      auth,
      email,
      existing.version === 2 ? await credential(pin, existing.login) : pin,
    );
  }
  const token = crypto.randomUUID();
  const user = (
    await createUserWithEmailAndPassword(
      auth,
      token + "@trust.invalid",
      await credential(pin, token),
    )
  ).user;
  const uid = user.uid;
  const w = writeBatch(db);
  w.set(ref("accounts/" + uid), { id, code, ...(reset ? { reset } : {}) });
  w.set(ref("doors/" + code + "/names/" + id), {
    login: token,
    name: id,
    version: 2,
  });
  if (reset) w.update(ref("players/" + id), { uid });
  else w.set(ref("players/" + id), { uid, seen: 0, joined: serverTimestamp() });
  try {
    await w.commit();
  } catch (e) {
    await logout();
    if (reset)
      throw Error(
        "Recovery link expired or already used. Ask your host for another.",
      );
    throw e;
  }
}
export async function recovery(code: string, id: string) {
  const uid = (await read("players/" + id))?.uid;
  if (!uid || uid === auth.currentUser?.uid)
    throw Error("Select an active player.");
  const token = crypto.randomUUID();
  await put("resets/" + id, {
    token,
    uid,
    code,
    expires: Timestamp.fromMillis(Date.now() + 1800000),
  });
  return (
    location.origin + location.pathname + "#" + code + "." + id + "." + token
  );
}
export async function load(target: any) {
  const s: any = { ...target };
  await auth.authStateReady();
  const uid = auth.currentUser?.uid;
  if (!uid) return false;
  const id = (await read("accounts/" + uid))?.id;
  if (!id) {
    await logout();
    return false;
  }
  const mine = await read("players/" + id).catch((err) => {
    if (err.code !== "permission-denied") throw err;
    return undefined;
  });
  if (mine?.uid !== uid) {
    await logout();
    return false;
  }
  const [members, eps, cast, cfg, admin] = await Promise.all([
    list("players"),
    list("episodes"),
    read("config/cast"),
    read("config/private"),
    read("admins/" + uid),
  ]);
  if (members[id]?.uid !== uid) {
    await logout();
    return false;
  }
  let seen = members[id].seen;
  answers = [];
  Object.assign(s, {
    id,
    seen,
    admin: !!admin,
    code: cfg?.code,
    cast: cast?.names || [],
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
      let path = "episodes/" + e.id;
      if (+e.id <= seen) {
        let result = await read("results/" + e.id);
        let ps = await list(path + "/picks");
        if (result) {
          s.rs[e.id] = result;
          let hidden = await list(path + "/hidden");
          for (let i in ps) if (hidden[i]?.active) ps[i].chip = chips[4];
        }
        s.ps[e.id] = ps;
      } else if (+e.id === seen + 1) {
        if (lock(e) <= Date.now())
          answers = (await read("checks/" + e.id))?.answers || [];
        let p = await read(path + "/picks/" + id);
        if (p) {
          if ((await read(path + "/hidden/" + id))?.active) p.chip = chips[4];
          s.ps[e.id] = { [id]: p };
        }
      }
    }),
  );
  const start = Date.UTC(2026, 11, 23);
  await Promise.all(
    Array.from(
      {
        length: Math.max(
          1,
          Math.min(70, Math.floor((Date.now() - start) / 86400000) + 1),
        ),
      },
      async (_, n) => {
        const date = day(start + n * 86400000),
          key = "archive:" + app.options.projectId + ":" + date;
        let rows = localStorage.getItem(key);
        if (!rows) {
          rows = JSON.stringify(
            Object.values(await list("games/" + date + "/scores")),
          );
          if (date < day(Date.now())) localStorage.setItem(key, rows);
        }
        s.games.push(...JSON.parse(rows));
      },
    ),
  );
  Object.assign(target, s);
  return true;
}
export async function save(e: Episode, i: string, p: PickRow, old?: PickRow) {
  let w = writeBatch(db),
    prefix = "episodes/" + e.id,
    hidden = p.chip === chips[4],
    ledger = "players/" + i + "/chips/";
  let token = p.chip && !hidden ? key(e, p.chip) : "";
  w.set(ref(prefix + "/picks/" + i), {
    ...p,
    chip: hidden ? "" : p.chip,
    token,
  });
  w.set(ref(prefix + "/hidden/" + i), { active: hidden });
  if (old?.chip && old.chip !== p.chip)
    w.delete(ref(ledger + key(e, old.chip)));
  if (p.chip) w.set(ref(ledger + key(e, p.chip)), { e: e.id });
  await w.commit();
}
export const seen = (id: string, n: number) =>
  updateDoc(ref("players/" + id), { seen: n });
export const put = (path: string, data: any) => setDoc(ref(path), data);
export const schedule = (e: Episode) =>
  put("episodes/" + e.id, { ...e, lock: Timestamp.fromMillis(lock(e)) });
export async function rotate(code: string, next: string) {
  let w = writeBatch(db),
    names = await directory(code);
  for (let i in names) {
    w.set(ref("doors/" + next + "/names/" + i), names[i]);
    w.delete(ref("doors/" + code + "/names/" + i));
  }
  w.set(ref("config/private"), { code: next });
  await w.commit();
}
export async function removePlayer(code: string, id: string) {
  let w = writeBatch(db);
  w.update(ref("players/" + id), { uid: null });
  let r = ref("doors/" + code + "/names/" + id);
  w.delete(r);
  await w.commit();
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
let answers: string[] = [];
export function challenge() {
  return answers.length > 0;
}
export async function check(e: string, name: string) {
  return answers.includes(await digest(e + "|" + name));
}
export async function publish(e: string, r: import("./engine").Result) {
  let batch = writeBatch(db);
  batch.set(ref("results/" + e), r);
  batch.set(ref("checks/" + e), {
    answers: await Promise.all(
      [...r.ban, ...r.kill, ...r.departed].map((x) => digest(e + "|" + x)),
    ),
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
) {
  const today = day(Date.now());
  const next = [s.id, s.seen, today, s.eps.length].join(":");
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
    eps.map(({ id, date, final, closed }) => [id, date, final, closed]).sort();
  const dates = compare(sorted(s.eps)),
    people = compare(s.players.toSorted());
  stops.push(
    onSnapshot(
      collection(db, "episodes"),
      options,
      (x) => {
        if (!x.metadata.fromCache && !x.metadata.hasPendingWrites)
          dates(sorted(x.docs.map((d) => d.data())));
      },
      offline,
    ),
  );
  stops.push(
    onSnapshot(
      collection(db, "players"),
      options,
      (x) => {
        if (!x.metadata.fromCache && !x.metadata.hasPendingWrites)
          people(
            x.docs
              .filter((d) => d.data().uid !== null)
              .map((d) => d.id)
              .sort(),
          );
      },
      offline,
    ),
  );
  for (const name of [
    "config/cast",
    "config/private",
    ...s.eps.slice(0, s.seen).map((e: Episode) => "results/" + e.id),
  ]) {
    const check = compare(
      name === "config/cast"
        ? s.cast
        : name === "config/private"
          ? s.code
          : s.rs[name.split("/")[1]],
    );
    stops.push(
      onSnapshot(
        ref(name),
        options,
        (x) => {
          if (!x.metadata.fromCache && !x.metadata.hasPendingWrites)
            check(
              name === "config/cast"
                ? x.data()?.names || []
                : name === "config/private"
                  ? x.data()?.code
                  : x.data(),
            );
        },
        offline,
      ),
    );
  }
  stops.push(
    onSnapshot(
      collection(db, "games/" + today + "/scores"),
      options,
      (x) => {
        if (!x.metadata.hasPendingWrites && !x.metadata.fromCache)
          scores(x.docs.map((d) => d.data()));
      },
      offline,
    ),
  );
}
