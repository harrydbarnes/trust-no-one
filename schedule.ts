import {
  runTransaction,
  doc,
  Timestamp,
  type Firestore,
} from "firebase/firestore";
import { lock, type Episode } from "./engine.ts";
// A concurrent manual edit, another tab or another admin always wins.
export async function commitDates(
  db: Firestore,
  existing: Episode[],
  rows: Episode[],
  manual = false,
) {
  const ref = (path: string) => doc(db, path);
  if (!rows.length || !existing.length) return false;
  return runTransaction(db, async (tx) => {
    for (const e of existing) {
      const live = (await tx.get(ref("episodes/" + e.id))).data();
      if (!live || live.date !== e.date || live.final) return false;
    }
    for (const e of rows)
      if ((await tx.get(ref("episodes/" + e.id))).exists()) return false;
    if (!manual && rows.some((e) => lock(e) <= Date.now())) return false;
    for (const e of rows) {
      tx.set(ref("inviteDeadlines/" + e.id), {lock:Timestamp.fromMillis(lock(e))});
      tx.set(ref("episodes/" + e.id), {
        ...e,
        lock: Timestamp.fromMillis(lock(e)),
      });
    }
    return true;
  });
}
