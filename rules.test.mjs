import {
  initializeTestEnvironment,
  assertFails,
  assertSucceeds,
} from "@firebase/rules-unit-testing";
import {
  doc,
  setDoc,
  getDoc,
  updateDoc,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
test("invite, private picks, lock, chip ledger and one daily score", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    const db = env.authenticatedContext("a").firestore(),
      other = env.authenticatedContext("b").firestore();
    const seed = async (rows) =>
      env.withSecurityRulesDisabled(async (c) => {
        const d = c.firestore();
        for (let [path, data] of Object.entries(rows))
          await setDoc(doc(d, path), data);
      });
    const episode = (offset) => ({
      lock: new Date(Date.now() + offset),
      final: false,
      closed: false,
    });
    await seed({
      "config/private": { code: "example" },
      "config/cast": { names: ["A", "B", "C", "D", "E"] },
      "players/b": { uid: "b", seen: 2 },
      "accounts/b": { id: "b" },
      "episodes/1": episode(60000),
      "episodes/2": episode(90000),
    });
    function join(code) {
      let w = writeBatch(db);
      w.set(doc(db, "accounts/a"), { id: "a", code });
      w.set(doc(db, "players/a"), {
        uid: "a",
        seen: 0,
        joined: serverTimestamp(),
      });
      w.set(doc(db, "doors/" + code + "/names/a"), {
        name: "a",
        login: crypto.randomUUID(),
      });
      return w.commit();
    }
    await assertFails(join("wrong"));
    await assertSucceeds(join("example"));
    function pick(e, original = ["A", "B", "C"], count = 3) {
      let w = writeBatch(db);
      w.set(doc(db, "episodes/" + e + "/picks/a"), {
        ban: "A",
        kill: "B",
        offer: "",
        original,
        removed: 3,
        count,
        chip: "Dagger",
        target: "ban",
        token: "A0",
        last: [],
        stake: 0,
        side: "Faithful",
      });
      w.set(doc(db, "episodes/" + e + "/hidden/a"), { active: false });
      w.set(doc(db, "players/a/chips/A0"), { e });
      return w.commit();
    }
    const four = ["A", "B", "C", "D"];
    await assertFails(pick("1", four, 3));
    await assertFails(pick("1", ["A", "B", "C", "A"], 4));
    await assertFails(pick("1", ["A", "B", "C", "Z"], 4));
    await assertFails(pick("1", [...four, "E"], 4));
    await assertSucceeds(pick("1", four, 4));
    await assertSucceeds(pick("1"));
    async function switchChip(from, token, chip) {
      const batch = writeBatch(db);
      batch.update(doc(db, "episodes/1/picks/a"), {
        token,
        chip,
        rival: "b",
        extra: "C",
      });
      batch.delete(doc(db, "players/a/chips/" + from));
      batch.set(doc(db, "players/a/chips/" + token), { e: "1" });
      return batch.commit();
    }
    await assertSucceeds(switchChip("A0", "A1", "Split Vote"));
    await assertSucceeds(switchChip("A1", "A3", "Betrayal"));
    await assertSucceeds(switchChip("A3", "A0", "Dagger"));
    await assertFails(getDoc(doc(other, "episodes/1/picks/a")));
    await seed({ "episodes/1": episode(-1000) });
    await assertFails(pick("1"));
    await assertFails(switchChip("A0", "A1", "Split Vote"));
    await assertSucceeds(getDoc(doc(other, "episodes/1/picks/a")));
    await assertFails(getDoc(doc(other, "episodes/1/hidden/a")));
    // A watched episode can be opened before the host publishes a result.
    const result = doc(db, "results/1");
    await assertFails(getDoc(result));
    await assertSucceeds(updateDoc(doc(db, "players/a"), { seen: 1 }));
    assert.equal((await assertSucceeds(getDoc(result))).exists(), false);
    await assertFails(getDoc(doc(db, "results/2")));
    await seed({
      "results/1": { ban: ["B"], kill: [] },
    });
    assert.deepEqual((await assertSucceeds(getDoc(result))).data().ban, ["B"]);
    await assertFails(pick("2"));
    await seed({ "results/1": { ban: [], kill: ["A"] } });
    await assertSucceeds(pick("2"));
    let date = new Date().toISOString().slice(0, 10),
      save = () =>
        setDoc(doc(db, "games/" + date + "/scores/a_Spot"), {
          date,
          id: "a",
          game: "Spot",
          points: 10,
        });
    await assertFails(
      setDoc(doc(db, "games/" + date + "/scores/a_Cipher"), {
        date,
        id: "a",
        game: "Cipher",
        points: 10,
        extra: "bloat",
      }),
    );
    await assertSucceeds(save());
    await assertFails(save());
  } finally {
    await env.cleanup();
  }
});
test("only a current, private, one-use reset can transfer a player record", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      for (let [path, value] of Object.entries({
        "players/person": { uid: "old", seen: 2 },
        "accounts/old": { id: "person" },
        "config/private": { code: "sample" },
        "doors/sample/names/person": {
          login: crypto.randomUUID(),
          name: "person",
        },
        "resets/person": {
          token: "private",
          uid: "old",
          code: "sample",
          expires: new Date(Date.now() + 60000),
        },
      }))
        await setDoc(doc(db, path), value);
    });
    function claim(uid, reset) {
      const db = env.authenticatedContext(uid).firestore(),
        w = writeBatch(db);
      w.set(doc(db, "accounts/" + uid), {
        id: "person",
        code: "sample",
        reset,
      });
      w.set(doc(db, "doors/sample/names/person"), {
        name: "person",
        login: crypto.randomUUID(),
        version: 2,
      });
      w.update(doc(db, "players/person"), { uid });
      return w.commit();
    }
    await assertFails(
      getDoc(doc(env.authenticatedContext("old").firestore(), "resets/person")),
    );
    await assertFails(claim("next", "wrong"));
    await assertSucceeds(claim("next", "private"));
    await assertFails(claim("another", "private"));
  } finally {
    await env.cleanup();
  }
});
