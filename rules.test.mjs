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
  deleteDoc,
  writeBatch,
  serverTimestamp,
} from "firebase/firestore";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { buildPickPayload, finalizePickTarget } from "./engine.ts";

const hashRecovery = (code) =>
  createHash("sha256").update("tno-recovery:" + code).digest("hex");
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
      "config/cast": { names: ["A", "B", "C", "D", "E", "F"] },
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
      w.set(doc(db, "episodes/" + e + "/hidden/a"), { active: false, shield: false, target: "" });
      w.set(doc(db, "players/a/chips/A0"), { e });
      return w.commit();
    }
    const four = ["A", "B", "C", "D"];
    const five = [...four, "E"];
    await assertFails(pick("1", four, 3));
    await assertFails(pick("1", ["A", "B", "C", "A"], 4));
    await assertFails(pick("1", ["A", "B", "C", "Z"], 4));
    await assertFails(pick("1", five, 4));
    await assertFails(pick("1", [...five, "F"], 6));
    await assertSucceeds(pick("1", five, 5));
    await assertSucceeds(pick("1", four, 5));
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
      setDoc(doc(db, "games/" + date + "/scores/a_TraitorTile"), {
        date,
        id: "a",
        game: "TraitorTile",
        points: 10,
        extra: "bloat",
      }),
    );
    for (const game of ["ChestHunt", "TraitorTile", "Letter", "Armoury", "Cipher", "Cauldron"]) {
      const result = setDoc(doc(db, "games/" + date + "/scores/a_" + game), {
        date, id: "a", game, points: 8,
      });
      if (game === "ChestHunt" || game === "TraitorTile") await assertSucceeds(result);
      else await assertFails(result);
    }
    const metric = doc(db, "games/"+date+"/trialEvents/a_Spot_finish");
    const stats = { date, id:"a", game:"Spot", event:"finish", seconds:91, attempts:2, mask:0, cursed:false };
    await assertFails(setDoc(metric,{...stats,guesses:[]}));
    await assertFails(setDoc(metric,{...stats,seconds:-1}));
    await assertFails(setDoc(doc(other,metric.path),stats));
    await assertSucceeds(setDoc(metric,stats));
    await assertFails(getDoc(doc(other,metric.path)));
    await assertFails(setDoc(metric,stats));
    const start = doc(db, "games/" + date + "/trialStarts/a_Spot");
    const marker = { date, id: "a", game: "Spot" };
    await assertFails(setDoc(start, { ...marker, guesses: [] }));
    await assertFails(setDoc(doc(other, start.path), marker));
    await assertSucceeds(setDoc(start, marker));
    await assertFails(setDoc(start, marker));
    await assertFails(getDoc(doc(other, start.path)));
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

test("multi-league creation, join, picks, spoiler protection, role separation, and self-service recovery", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    const hostUid = "host-user";
    const guestUid = "guest-user";
    const recoveryUid = "recovery-user";
    const hostDb = env.authenticatedContext(hostUid).firestore();
    const guestDb = env.authenticatedContext(guestUid).firestore();
    const recoveryDb = env.authenticatedContext(recoveryUid).firestore();
    const anonDb = env.unauthenticatedContext().firestore();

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
      "config/cast": { names: ["A", "B", "C", "D", "E"] },
      "episodes/1": episode(60000),
      "episodes/2": episode(90000),
    });

    // 1. Self-service league creation + automatic host assignment + doors/{code} lookup
    const leagueId = "league_alpha_1";
    const code = "SecretInviteCode1234";
    const createBatch = writeBatch(hostDb);
    createBatch.set(doc(hostDb, `leagues/${leagueId}`), {
      name: "Alpha League",
      code,
      hostUid,
      hostName: "alice",
      created: serverTimestamp(),
    });
    createBatch.set(doc(hostDb, `leagues/${leagueId}/hosts/${hostUid}`), {
      role: "host",
    });
    createBatch.set(doc(hostDb, `doors/${code}`), {
      leagueId,
      leagueName: "Alpha League",
      hostName: "alice",
    });
    createBatch.set(doc(hostDb, `accounts/${hostUid}`), {
      id: "alice",
      code,
      leagueId,
      leagues: { [leagueId]: { id: "alice", code, name: "Alpha League" } },
    });
    createBatch.set(doc(hostDb, `leagues/${leagueId}/players/alice`), {
      uid: hostUid,
      seen: 0,
      joined: serverTimestamp(),
    });
    createBatch.set(doc(hostDb, `doors/${code}/names/alice`), {
      name: "alice",
      login: crypto.randomUUID(),
    });
    await assertSucceeds(createBatch.commit());

    // Invalid accounts.leagues shapes are rejected
    await assertFails(
      updateDoc(doc(hostDb, `accounts/${hostUid}`), {
        leagues: [{ leagueId, id: "alice", code }],
      }),
    );
    await assertFails(
      updateDoc(doc(hostDb, `accounts/${hostUid}`), {
        leagues: { [leagueId]: { id: "alice", code: 12345 } },
      }),
    );

    // Unauthenticated user can get doors/{code} for personalised invitation screen
    const doorSnap = await assertSucceeds(getDoc(doc(anonDb, `doors/${code}`)));
    assert.equal(doorSnap.data().leagueName, "Alpha League");

    // 2. Joining a private league with optional recoveryHash
    const recoveryCode = "ABCD2345EFGH6789";
    const recoveryHash = hashRecovery(recoveryCode);
    const joinBatch = writeBatch(guestDb);
    joinBatch.set(doc(guestDb, `accounts/${guestUid}`), {
      id: "bob",
      code,
      leagueId,
      leagues: { [leagueId]: { id: "bob", code, name: "Alpha League" } },
    });
    joinBatch.set(doc(guestDb, `leagues/${leagueId}/players/bob`), {
      uid: guestUid,
      seen: 0,
      joined: serverTimestamp(),
    });
    joinBatch.set(doc(guestDb, `doors/${code}/names/bob`), {
      name: "bob",
      login: crypto.randomUUID(),
      recoveryHash,
    });
    await assertSucceeds(joinBatch.commit());

    // Non-host cannot overwrite an existing player's door entry
    await assertFails(
      setDoc(doc(guestDb, `doors/${code}/names/alice`), {
        name: "alice",
        login: crypto.randomUUID(),
        version: 2,
      }),
    );

    // Making picks + updating submittedEp in private league
    const pickBatch = writeBatch(guestDb);
    pickBatch.set(doc(guestDb, `leagues/${leagueId}/episodes/1/picks/bob`), {
      ban: "A",
      kill: "B",
      offer: "",
      original: ["A", "B", "C"],
      removed: 3,
      count: 3,
      chip: "Dagger",
      target: "ban",
      token: "A0",
      last: [],
      stake: 0,
      side: "Faithful",
    });
    pickBatch.set(doc(guestDb, `leagues/${leagueId}/episodes/1/hidden/bob`), {
      active: false, shield: false, target: "",
    });
    pickBatch.set(doc(guestDb, `leagues/${leagueId}/players/bob/chips/A0`), {
      e: "1",
    });
    pickBatch.update(doc(guestDb, `leagues/${leagueId}/players/bob`), {
      submittedEp: "1",
    });
    await assertSucceeds(pickBatch.commit());

    // Invalid submittedEp (>10 chars) is rejected
    await assertFails(
      updateDoc(doc(guestDb, `leagues/${leagueId}/players/bob`), {
        submittedEp: "way-too-long-ep",
      }),
    );

    // 3. Spoiler protection on shared results/{e}
    await seed({
      "episodes/1": episode(-1000),
      "results/1": { ban: ["A"], kill: ["B"] },
    });
    // Blocked while seen == 0
    await assertFails(getDoc(doc(guestDb, "results/1")));
    // Advance seen to 1, then allowed
    await assertSucceeds(
      updateDoc(doc(guestDb, `leagues/${leagueId}/players/bob`), { seen: 1 }),
    );
    const resSnap = await assertSucceeds(getDoc(doc(guestDb, "results/1")));
    assert.deepEqual(resSnap.data().ban, ["A"]);

    // Spoofing accounts.leagues[leagueId].id to another player with higher seen cannot bypass spoiler guard
    await assertSucceeds(
      updateDoc(doc(hostDb, `accounts/${hostUid}`), {
        leagues: { [leagueId]: { id: "bob", code, name: "Alpha League" } },
      }),
    );
    await assertFails(getDoc(doc(hostDb, "results/1")));
    await assertSucceeds(
      updateDoc(doc(hostDb, `accounts/${hostUid}`), {
        leagues: { [leagueId]: { id: "alice", code, name: "Alpha League" } },
      }),
    );

    // 4. Role separation: league host can manage own league, cannot write shared series data
    await assertSucceeds(
      updateDoc(doc(hostDb, `leagues/${leagueId}`), { name: "Alpha Renamed" }),
    );
    await assertSucceeds(
      setDoc(doc(hostDb, `leagues/${leagueId}/resets/bob`), {
        token: "tok",
        uid: guestUid,
        code,
        expires: new Date(Date.now() + 60000),
      }),
    );
    // League host cannot write shared episodes, config/cast, or results
    await assertFails(setDoc(doc(hostDb, "episodes/3"), episode(120000)));
    await assertFails(
      setDoc(doc(hostDb, "config/cast"), { names: ["Hacked"] }),
    );
    await assertFails(
      setDoc(doc(hostDb, "results/1"), { ban: ["C"], kill: [] }),
    );

    // 5. Self-service recovery using plaintext recovery code verified against door.recoveryHash (single-use)
    const nextRecoveryCode = "WXYZ9876QRST5432";
    const nextRecoveryHash = hashRecovery(nextRecoveryCode);
    function recover(uid, rec, storedHash = nextRecoveryHash) {
      const d = env.authenticatedContext(uid).firestore();
      const w = writeBatch(d);
      w.set(doc(d, `accounts/${uid}`), {
        id: "bob",
        code,
        leagueId,
        recovery: rec,
        leagues: { [leagueId]: { id: "bob", code, name: "Alpha Renamed" } },
      });
      w.set(doc(d, `doors/${code}/names/bob`), {
        name: "bob",
        login: crypto.randomUUID(),
        version: 2,
        recoveryHash: storedHash,
      });
      w.update(doc(d, `leagues/${leagueId}/players/bob`), { uid });
      return w.commit();
    }
    await assertFails(recover(recoveryUid, "WRONG000CODE1111"));
    // Passing the public door.recoveryHash itself must FAIL (prevents seat takeover from public door doc)
    await assertFails(recover(recoveryUid, recoveryHash, nextRecoveryHash));
    // Reusing the same recoveryHash on the rotated door doc must FAIL
    await assertFails(recover(recoveryUid, recoveryCode, recoveryHash));
    // Valid plaintext recovery code rotating login + recoveryHash succeeds
    await assertSucceeds(recover(recoveryUid, recoveryCode, nextRecoveryHash));
    // Replaying old plaintext recovery code fails
    await assertFails(
      recover("replay-user", recoveryCode, hashRecovery("THIRD000CODE9999")),
    );

    // 6. Joining a second league reusing the same authenticated uid and keeping both entries in accounts.leagues
    const league2Id = "league_beta_2";
    const code2 = "BetaSecretInvite5678";
    const host2Uid = "host2-user";
    const host2Db = env.authenticatedContext(host2Uid).firestore();
    const createLeague2 = writeBatch(host2Db);
    createLeague2.set(doc(host2Db, `leagues/${league2Id}`), {
      name: "Beta League",
      code: code2,
      hostUid: host2Uid,
      hostName: "carol",
      created: serverTimestamp(),
    });
    createLeague2.set(doc(host2Db, `leagues/${league2Id}/hosts/${host2Uid}`), {
      name: "carol",
      added: serverTimestamp(),
    });
    createLeague2.set(doc(host2Db, `doors/${code2}`), {
      leagueId: league2Id,
      leagueName: "Beta League",
      hostName: "carol",
    });
    createLeague2.set(doc(host2Db, `accounts/${host2Uid}`), {
      id: "carol",
      code: code2,
      leagueId: league2Id,
      leagues: {
        [league2Id]: { id: "carol", code: code2, name: "Beta League" },
      },
    });
    createLeague2.set(doc(host2Db, `leagues/${league2Id}/players/carol`), {
      uid: host2Uid,
      seen: 0,
      joined: serverTimestamp(),
    });
    createLeague2.set(doc(host2Db, `doors/${code2}/names/carol`), {
      name: "carol",
      login: crypto.randomUUID(),
    });
    await assertSucceeds(createLeague2.commit());

    const joinSecond = writeBatch(recoveryDb);
    joinSecond.set(doc(recoveryDb, `accounts/${recoveryUid}`), {
      id: "bobby",
      code: code2,
      leagueId: league2Id,
      leagues: {
        [leagueId]: { id: "bob", code, name: "Alpha Renamed" },
        [league2Id]: { id: "bobby", code: code2, name: "Beta League" },
      },
    });
    joinSecond.set(doc(recoveryDb, `leagues/${league2Id}/players/bobby`), {
      uid: recoveryUid,
      seen: 0,
      joined: serverTimestamp(),
    });
    joinSecond.set(doc(recoveryDb, `doors/${code2}/names/bobby`), {
      name: "bobby",
      login: crypto.randomUUID(),
      version: 2,
      recoveryHash: "sha256_bobby_recovery_hash_112233",
    });
    await assertSucceeds(joinSecond.commit());

    // Even with active leagueId == league2Id and id == "bobby", membership in leagueId ("bob") still works via map entry
    assert.equal(
      (
        await assertSucceeds(getDoc(doc(recoveryDb, `leagues/${leagueId}`)))
      ).exists(),
      true,
    );
    assert.equal(
      (
        await assertSucceeds(getDoc(doc(recoveryDb, `leagues/${league2Id}`)))
      ).exists(),
      true,
    );
    // Switching back to leagueId unlocks results/1 again (bob has seen == 1)
    await assertFails(getDoc(doc(recoveryDb, "results/1")));
    await assertSucceeds(
      updateDoc(doc(recoveryDb, `accounts/${recoveryUid}`), {
        leagueId,
        id: "bob",
        code,
      }),
    );
    assert.deepEqual(
      (await assertSucceeds(getDoc(doc(recoveryDb, "results/1")))).data().ban,
      ["A"],
    );

    // 7. Non-admin League Host rotating invite code (oldCode -> nextCode) in one batch
    const nextCode = "RotatedInviteCode9876";
    const aliceDoor = (
      await assertSucceeds(getDoc(doc(anonDb, `doors/${code}/names/alice`)))
    ).data();
    const bobDoor = (
      await assertSucceeds(getDoc(doc(anonDb, `doors/${code}/names/bob`)))
    ).data();
    function rotateInvite(actorDb, oldC, newC) {
      const w = writeBatch(actorDb);
      w.set(doc(actorDb, `doors/${newC}/names/alice`), aliceDoor);
      w.delete(doc(actorDb, `doors/${oldC}/names/alice`));
      w.set(doc(actorDb, `doors/${newC}/names/bob`), bobDoor);
      w.delete(doc(actorDb, `doors/${oldC}/names/bob`));
      w.update(doc(actorDb, `leagues/${leagueId}`), { code: newC });
      w.set(doc(actorDb, `doors/${newC}`), {
        leagueId,
        leagueName: "Alpha Renamed",
        hostName: "alice",
      });
      w.delete(doc(actorDb, `doors/${oldC}`));
      return w.commit();
    }
    // Non-host cannot rotate
    await assertFails(rotateInvite(recoveryDb, code, nextCode));
    // Non-admin host of another league cannot rotate Alpha League
    await assertFails(rotateInvite(host2Db, code, nextCode));
    // Non-admin Alpha League Host rotates successfully in a single batch
    await assertSucceeds(rotateInvite(hostDb, code, nextCode));
    assert.equal(
      (await assertSucceeds(getDoc(doc(anonDb, `doors/${nextCode}`)))).data()
        .leagueName,
      "Alpha Renamed",
    );
    assert.equal(
      (
        await assertSucceeds(
          getDoc(doc(anonDb, `doors/${nextCode}/names/alice`)),
        )
      ).data().login,
      aliceDoor.login,
    );
    await assertFails(getDoc(doc(anonDb, `doors/${code}/names/alice`)));
    // Host cannot write schema-polluting door name entries
    await assertFails(
      setDoc(doc(hostDb, `doors/${nextCode}/names/evil`), {
        name: "evil",
        login: crypto.randomUUID(),
        bloat: "nope",
      }),
    );
    // New player joins via rotated code (and fails via old code)
    const lateDb = env.authenticatedContext("late-user").firestore();
    function joinAlphaWith(c) {
      const w = writeBatch(lateDb);
      w.set(doc(lateDb, "accounts/late-user"), {
        id: "dana",
        code: c,
        leagueId,
        leagues: { [leagueId]: { id: "dana", code: c, name: "Alpha Renamed" } },
      });
      w.set(doc(lateDb, `leagues/${leagueId}/players/dana`), {
        uid: "late-user",
        seen: 0,
        joined: serverTimestamp(),
      });
      w.set(doc(lateDb, `doors/${c}/names/dana`), {
        name: "dana",
        login: crypto.randomUUID(),
      });
      return w.commit();
    }
    await assertFails(joinAlphaWith(code));
    await assertSucceeds(joinAlphaWith(nextCode));

    // 8. Non-admin League Host write restrictions on leagues/{leagueId}/players/{i} (Item 15)
    // Host cannot overwrite another player's uid to their own UID (would leak pre-lock picks)
    await assertFails(
      updateDoc(doc(hostDb, `leagues/${leagueId}/players/dana`), {
        uid: hostUid,
      }),
    );
    // Host cannot overwrite another player's uid to any non-null string
    await assertFails(
      updateDoc(doc(hostDb, `leagues/${leagueId}/players/dana`), {
        uid: "spoofed-uid",
      }),
    );
    // Host cannot modify another player's seen or joined fields
    await assertFails(
      updateDoc(doc(hostDb, `leagues/${leagueId}/players/dana`), {
        seen: 5,
      }),
    );
    await assertFails(
      updateDoc(doc(hostDb, `leagues/${leagueId}/players/dana`), {
        joined: serverTimestamp(),
      }),
    );
    await assertFails(
      updateDoc(doc(hostDb, `leagues/${leagueId}/players/dana`), {
        uid: null,
        seen: 1,
      }),
    );
    // Host cannot create or delete player docs directly
    await assertFails(
      setDoc(doc(hostDb, `leagues/${leagueId}/players/ghost`), {
        uid: hostUid,
        seen: 0,
        joined: serverTimestamp(),
      }),
    );
    await assertFails(
      deleteDoc(doc(hostDb, `leagues/${leagueId}/players/dana`)),
    );
    // Host cannot remove themselves
    await assertFails(
      updateDoc(doc(hostDb, `leagues/${leagueId}/players/alice`), {
        uid: null,
      }),
    );
    // Non-admin League Host CAN remove another player by setting { uid: null }
    await assertSucceeds(
      updateDoc(doc(hostDb, `leagues/${leagueId}/players/dana`), {
        uid: null,
      }),
    );
    assert.equal(
      (
        await assertSucceeds(
          getDoc(doc(hostDb, `leagues/${leagueId}/players/dana`)),
        )
      ).data().uid,
      null,
    );

    // 9. Existing signed-in account UID (hostUid in League A) can attach League B via League B's valid recovery code
    const eveDb = env.authenticatedContext("eve-user").firestore();
    const eveRecCode = "EVEB1234CODE5678";
    const eveJoin = writeBatch(eveDb);
    eveJoin.set(doc(eveDb, "accounts/eve-user"), {
      id: "eve",
      code: code2,
      leagueId: league2Id,
      leagues: {
        [league2Id]: { id: "eve", code: code2, name: "Beta League" },
      },
    });
    eveJoin.set(doc(eveDb, `leagues/${league2Id}/players/eve`), {
      uid: "eve-user",
      seen: 0,
      joined: serverTimestamp(),
    });
    eveJoin.set(doc(eveDb, `doors/${code2}/names/eve`), {
      name: "eve",
      login: crypto.randomUUID(),
      version: 2,
      recoveryHash: hashRecovery(eveRecCode),
    });
    await assertSucceeds(eveJoin.commit());

    const attachRec = writeBatch(hostDb);
    attachRec.set(doc(hostDb, `accounts/${hostUid}`), {
      id: "eve",
      code: code2,
      leagueId: league2Id,
      recovery: eveRecCode,
      leagues: {
        [leagueId]: { id: "alice", code: nextCode, name: "Alpha Renamed" },
        [league2Id]: { id: "eve", code: code2, name: "Beta League" },
      },
    });
    attachRec.set(doc(hostDb, `doors/${code2}/names/eve`), {
      name: "eve",
      login: crypto.randomUUID(),
      version: 2,
      recoveryHash: hashRecovery("EVEB9876NEXT4321"),
    });
    attachRec.update(doc(hostDb, `leagues/${league2Id}/players/eve`), {
      uid: hostUid,
    });
    await assertSucceeds(attachRec.commit());
    assert.equal(
      (
        await assertSucceeds(
          getDoc(doc(hostDb, `leagues/${league2Id}/players/eve`)),
        )
      ).data().uid,
      hostUid,
    );
    assert.equal(
      (await assertSucceeds(getDoc(doc(hostDb, `leagues/${leagueId}`))))
        .exists(),
      true,
    );
  } finally {
    await env.cleanup();
  }
});

test("legacy single-league self-service recovery rotates login/recoveryHash and blocks replay and admins", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    const initialLogin = crypto.randomUUID();
    const bossLogin = crypto.randomUUID();
    const initialCode = "LEG12345CODE6789";
    const rotatedCode = "LEG98765CODE4321";
    const bossCode = "BOSS1111CODE2222";
    const initialHash = hashRecovery(initialCode);
    const rotatedHash = hashRecovery(rotatedCode);
    const bossHash = hashRecovery(bossCode);
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      for (const [path, value] of Object.entries({
        "config/private": { code: "sample" },
        "players/person": { uid: "old", seen: 2 },
        "accounts/old": {
          id: "person",
          code: "sample",
          leagueId: "",
          leagues: { legacy: { id: "person", code: "sample" } },
        },
        "doors/sample/names/person": {
          name: "person",
          login: initialLogin,
          version: 2,
          recoveryHash: initialHash,
        },
        "players/boss": { uid: "boss-uid", seen: 2 },
        "admins/boss-uid": { role: "admin" },
        "doors/sample/names/boss": {
          name: "boss",
          login: bossLogin,
          version: 2,
          recoveryHash: bossHash,
        },
      })) {
        await setDoc(doc(db, path), value);
      }
    });

    function recoverLegacy(uid, targetId, rec, nextLogin, nextHash) {
      const d = env.authenticatedContext(uid).firestore();
      const w = writeBatch(d);
      w.set(doc(d, `accounts/${uid}`), {
        id: targetId,
        code: "sample",
        leagueId: "",
        recovery: rec,
        leagues: { legacy: { id: targetId, code: "sample" } },
      });
      w.set(doc(d, `doors/sample/names/${targetId}`), {
        name: targetId,
        login: nextLogin,
        version: 2,
        recoveryHash: nextHash,
      });
      w.update(doc(d, `players/${targetId}`), { uid });
      return w.commit();
    }

    // Wrong recovery code fails
    await assertFails(
      recoverLegacy(
        "rec-1",
        "person",
        "WRONG000CODE1111",
        crypto.randomUUID(),
        rotatedHash,
      ),
    );
    // Passing the public door.recoveryHash itself as recovery fails (blocks public-hash seat takeover)
    await assertFails(
      recoverLegacy(
        "rec-1",
        "person",
        initialHash,
        crypto.randomUUID(),
        rotatedHash,
      ),
    );
    // Unchanged recoveryHash fails
    await assertFails(
      recoverLegacy(
        "rec-1",
        "person",
        initialCode,
        crypto.randomUUID(),
        initialHash,
      ),
    );
    // Unchanged login fails
    await assertFails(
      recoverLegacy("rec-1", "person", initialCode, initialLogin, rotatedHash),
    );
    // Admin account recovery fails even with valid plaintext recovery code
    await assertFails(
      recoverLegacy(
        "attacker",
        "boss",
        bossCode,
        crypto.randomUUID(),
        hashRecovery("ATTACKER12345678"),
      ),
    );
    // Correct plaintext recovery code rotating login + recoveryHash succeeds
    const rotatedLogin = crypto.randomUUID();
    await assertSucceeds(
      recoverLegacy("rec-1", "person", initialCode, rotatedLogin, rotatedHash),
    );
    // Replay of old plaintext recovery code fails
    await assertFails(
      recoverLegacy(
        "rec-2",
        "person",
        initialCode,
        crypto.randomUUID(),
        hashRecovery("LEG44444CODE5555"),
      ),
    );
    // Old owner can no longer update their old player record
    await assertFails(
      updateDoc(
        doc(env.authenticatedContext("old").firestore(), "players/person"),
        {
          submittedEp: "3",
        },
      ),
    );
    // Recovered account can now read legacy config and player record
    const recDb = env.authenticatedContext("rec-1").firestore();
    assert.equal(
      (await assertSucceeds(getDoc(doc(recDb, "config/private")))).data().code,
      "sample",
    );
    // Unauthenticated/unauthorized delete on door entry fails
    await assertFails(deleteDoc(doc(recDb, "doors/sample/names/person")));
  } finally {
    await env.cleanup();
  }
});

import { commitDates } from "./schedule.ts";
test("series admin can append dates once, without overwriting a concurrent edit", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    const first = { id: "21", date: "2099-01-01", final: false, closed: false };
    const second = { ...first, id: "22", date: "2099-01-02" };
    const third = { ...first, id: "23", date: "2099-01-03", final: true };
    await env.withSecurityRulesDisabled(async (c) => {
      const db = c.firestore();
      await setDoc(doc(db, "admins/scheduler"), { active: true });
      await setDoc(doc(db, "episodes/21"), first);
    });
    const admin = env.authenticatedContext("scheduler").firestore();
    const player = env.authenticatedContext("viewer").firestore();
    await assertFails(commitDates(player, [first], [second]));
    assert.equal(
      await commitDates(admin, [{ ...first, date: "2099-01-05" }], [second]),
      false,
    );
    assert.equal(await commitDates(admin, [first], [second, third]), true);
    const guest = env.unauthenticatedContext().firestore();
    const deadline = await getDoc(doc(guest,"inviteDeadlines/22"));
    assert.deepEqual(Object.keys(deadline.data()), ["lock"]);
    await assertFails(getDoc(doc(guest,"episodes/22")));
    await assertFails(setDoc(doc(player,"inviteDeadlines/22"),deadline.data()));
    await assertFails(setDoc(doc(admin,"inviteDeadlines/22"),{...deadline.data(),note:"private"}));
    await updateDoc(doc(admin, "episodes/22"), { closed: true });
    assert.equal(await commitDates(admin, [first], [second, third]), false);
    assert.equal(
      (await getDoc(doc(player, "episodes/22"))).data().closed,
      true,
    );
    assert.equal(
      (await getDoc(doc(player, "episodes/23")))
        .data()
        .lock.toDate()
        .toISOString(),
      "2099-01-03T20:00:00.000Z",
    );
  } finally {
    await env.cleanup();
  }
});

test("noBan episodes enforce empty ban, chip restrictions, and optional earlyExit/earlyReturn", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    const db = env.authenticatedContext("a").firestore();
    const leagueId = "league_noban_1";
    const seed = async (rows) =>
      env.withSecurityRulesDisabled(async (c) => {
        const d = c.firestore();
        for (const [path, data] of Object.entries(rows)) {
          await setDoc(doc(d, path), data);
        }
      });

    await seed({
      "config/cast": { names: ["A", "B", "C", "D", "E"] },
      "players/a": { uid: "a", seen: 0 },
      "players/b": { uid: "b", seen: 0 },
      "accounts/a": {
        id: "a",
        leagueId,
        leagues: { [leagueId]: { id: "a" } },
      },
      [`leagues/${leagueId}/players/a`]: { uid: "a", seen: 0 },
      [`leagues/${leagueId}/players/b`]: { uid: "b", seen: 0 },
      "episodes/1": {
        lock: new Date(Date.now() + 60000),
        final: false,
        closed: true,
        noBan: true,
      },
      "episodes/2": {
        lock: new Date(Date.now() + 90000),
        final: false,
        closed: false,
      },
      "episodes/3": {
        lock: new Date(Date.now() + 120000),
        final: false,
        closed: false,
        noBan: true,
      },
      "results/1": { ban: [], kill: [] },
      "results/2": { ban: ["A"], kill: ["B"] },
    });

    const basePick = {
      ban: "",
      kill: "",
      offer: "",
      original: ["A", "B", "C"],
      removed: 3,
      count: 3,
      chip: "",
      target: "ban",
      token: "",
      last: [],
      stake: 0,
      side: "Faithful",
      earlyRemoval: "Returns",
    };

    function writeLegacyPick(e, pickData, { hidden = false, chipToken = "" } = {}) {
      const w = writeBatch(db);
      w.set(doc(db, `episodes/${e}/picks/a`), pickData);
      w.set(doc(db, `episodes/${e}/hidden/a`), { active: hidden, shield: false, target: hidden ? "victim" : "" });
      if (chipToken) w.set(doc(db, `players/a/chips/${chipToken}`), { e });
      if (hidden) w.set(doc(db, "players/a/chips/S4"), { e });
      return w.commit();
    }

    function writeLeaguePick(e, pickData, { hidden = false, chipToken = "" } = {}) {
      const w = writeBatch(db);
      w.set(doc(db, `leagues/${leagueId}/episodes/${e}/picks/a`), pickData);
      w.set(doc(db, `leagues/${leagueId}/episodes/${e}/hidden/a`), {
        active: hidden, shield: false, target: hidden ? "victim" : "",
      });
      if (chipToken)
        w.set(doc(db, `leagues/${leagueId}/players/a/chips/${chipToken}`), {
          e,
        });
      if (hidden)
        w.set(doc(db, `leagues/${leagueId}/players/a/chips/S4`), { e });
      return w.commit();
    }

    // Episode 1 (final: false, closed: true, noBan: true) accepts empty ban/kill/chip + valid earlyRemoval
    await assertSucceeds(writeLegacyPick("1", basePick));
    await assertSucceeds(writeLeaguePick("1", basePick));

    // All three-way earlyRemoval values and '' succeed
    for (const val of ["", "None", "Returns", "No return"]) {
      await assertSucceeds(writeLegacyPick("1", { ...basePick, earlyRemoval: val }));
      await assertSucceeds(writeLeaguePick("1", { ...basePick, earlyRemoval: val }));
    }

    // All 5 Yes/No optional twist fields accept 'Yes', 'No', and '' on both legacy and multi-league picks
    for (const val of ["Yes", "No", ""]) {
      const twistPick = {
        ...basePick,
        secretPair: val,
        plainSight: val,
        anyRecruit: val,
        shieldBlock: val,
        secretTraitor: val,
      };
      await assertSucceeds(writeLegacyPick("1", twistPick));
      await assertSucceeds(writeLeaguePick("1", twistPick));
    }

    // Rejects invalid values for the 5 optional twist fields and earlyRemoval
    for (const field of [
      "secretPair",
      "plainSight",
      "anyRecruit",
      "shieldBlock",
      "secretTraitor",
    ]) {
      await assertFails(writeLegacyPick("1", { ...basePick, [field]: "Maybe" }));
    }
    await assertFails(
      writeLeaguePick("1", { ...basePick, secretPair: "Maybe" }),
    );
    await assertFails(writeLegacyPick("1", { ...basePick, secretPair: true }));
    await assertFails(writeLegacyPick("1", { ...basePick, earlyRemoval: "Maybe" }));
    await assertFails(writeLegacyPick("1", { ...basePick, earlyExit: "Yes" }));
    await assertFails(writeLegacyPick("1", { ...basePick, stake: 21 }));

    // Rejects non-empty ban, non-empty kill, non-empty chip, and hidden active: true
    await assertFails(writeLegacyPick("1", { ...basePick, ban: "A" }));
    await assertFails(writeLegacyPick("1", { ...basePick, kill: "B" }));
    await assertFails(
      writeLegacyPick(
        "1",
        { ...basePick, chip: "Dagger", token: "A0" },
        { chipToken: "A0" },
      ),
    );
    await assertFails(
      writeLegacyPick(
        "1",
        { ...basePick, chip: "Betrayal", token: "A3", rival: "b" },
        { chipToken: "A3" },
      ),
    );
    await assertFails(writeLegacyPick("1", basePick, { hidden: true }));
    await assertFails(writeLeaguePick("1", basePick, { hidden: true }));

    // Episode 2 (no noBan field) still requires p.ban in cast
    await seed({ "players/a": { uid: "a", seen: 1 } });
    const ep2Base = {
      ...basePick,
      kill: "B",
      original: [],
      removed: 0,
      count: 0,
    };
    await assertFails(writeLegacyPick("2", ep2Base));
    await assertSucceeds(writeLegacyPick("2", { ...ep2Base, ban: "A" }));

    // Episode 3 (noBan: true, closed: false) allows Dagger/Split Vote on kill, blocks Clean Sweep/Betrayal/non-kill target
    await seed({ "players/a": { uid: "a", seen: 2 } });
    await assertSucceeds(
      writeLegacyPick(
        "3",
        { ...ep2Base, target: "kill", chip: "Dagger", token: "A0" },
        { chipToken: "A0" },
      ),
    );
    await assertFails(
      writeLegacyPick(
        "3",
        { ...ep2Base, target: "ban", chip: "Dagger", token: "A0" },
        { chipToken: "A0" },
      ),
    );
    await assertFails(
      writeLegacyPick(
        "3",
        { ...ep2Base, target: "kill", chip: "Clean Sweep", token: "A2" },
        { chipToken: "A2" },
      ),
    );
    await assertFails(
      writeLegacyPick(
        "3",
        { ...ep2Base, target: "kill", chip: "Betrayal", token: "A3", rival: "b" },
        { chipToken: "A3" },
      ),
    );
    await assertFails(
      writeLegacyPick("3", { ...ep2Base, target: "kill", chip: "Poisoned Chalice" }),
    );
  } finally {
    await env.cleanup();
  }
});

test("config/settings chipRefreshEps validates schema and controls chip rounds A-E", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    const adminDb = env.authenticatedContext("adm").firestore();
    const playerDb = env.authenticatedContext("plr").firestore();
    const anonDb = env.unauthenticatedContext().firestore();
    const ep = (offset) => ({
      lock: new Date(Date.now() + offset),
      final: false,
      closed: false,
    });
    await env.withSecurityRulesDisabled(async (c) => {
      const d = c.firestore();
      await setDoc(doc(d, "admins/adm"), { ok: true });
      await setDoc(doc(d, "config/cast"), { names: ["A", "B", "C", "D"] });
      await setDoc(doc(d,"players/victim"),{uid:"victim"});
      for (const n of ["1", "5", "6", "10", "14", "18"]) {
        await setDoc(doc(d, "episodes/" + n), ep(60000));
      }
      for (const prev of ["4", "5", "9", "13", "17"]) {
        await setDoc(doc(d, "results/" + prev), { ban: ["C"], kill: ["D"] });
      }
    });
    const prepEp = (n) =>
      env.withSecurityRulesDisabled(async (c) => {
        await setDoc(doc(c.firestore(), "players/plr"), {
          uid: "plr",
          seen: n - 1,
        });
      });

    // Auth & schema checks
    await assertFails(getDoc(doc(anonDb, "config/settings")));
    await assertSucceeds(getDoc(doc(playerDb, "config/settings")));
    await assertFails(
      setDoc(doc(playerDb, "config/settings"), { chipRefreshEps: [6] }),
    );
    await assertFails(setDoc(doc(adminDb, "config/settings"), {}));
    await assertFails(
      setDoc(doc(adminDb, "config/settings"), {
        chipRefreshEps: [6],
        extra: true,
      }),
    );
    await assertFails(
      setDoc(doc(adminDb, "config/settings"), { chipRefreshEps: [1] }),
    );
    await assertFails(
      setDoc(doc(adminDb, "config/settings"), { chipRefreshEps: [31] }),
    );
    await assertFails(
      setDoc(doc(adminDb, "config/settings"), { chipRefreshEps: [10, 6] }),
    );
    await assertFails(
      setDoc(doc(adminDb, "config/settings"), { chipRefreshEps: [6, 6] }),
    );
    await assertFails(
      setDoc(doc(adminDb, "config/settings"), {
        chipRefreshEps: [4, 8, 12, 16, 20],
      }),
    );
    await assertSucceeds(
      setDoc(doc(adminDb, "config/settings"), { chipRefreshEps: [] }),
    );
    await assertSucceeds(
      setDoc(doc(adminDb, "config/settings"), {
        chipRefreshEps: [6, 10, 14, 18],
      }),
    );
    await assertFails(deleteDoc(doc(adminDb, "config/settings")));

    const writeChipPick = (e, prefix, betray = false) => {
      const token = prefix + (betray ? "3" : "0");
      const w = writeBatch(playerDb);
      w.set(doc(playerDb, "episodes/" + e + "/picks/plr"), {
        ban: "A",
        kill: "B",
        offer: "",
        original: [],
        removed: 0,
        count: 0,
        chip: betray ? "Betrayal" : "Dagger",
        ...(betray ? { rival: "victim" } : {}),
        target: "ban",
        token,
        last: [],
        stake: 0,
        side: "Faithful",
      });
      w.set(doc(playerDb, "episodes/" + e + "/hidden/plr"), { active: false, shield: false, target: "" });
      w.set(doc(playerDb, "players/plr/chips/" + token), { e });
      return w.commit();
    };
    await prepEp(5);
    await assertFails(writeChipPick("5", "B"));
    await env.withSecurityRulesDisabled(async (c) => {
      const d = c.firestore();
      await setDoc(doc(d, "players/plr/chips/A3"), { e: "4" });
      await setDoc(doc(d, "episodes/4/picks/plr"), { chip: "Betrayal", rival: "victim", target: "ban" });
      await setDoc(doc(d, "episodes/4/picks/victim"), { ban: "A" });
    });
    await assertFails(writeChipPick("5", "A", true));
    await env.withSecurityRulesDisabled(c => deleteDoc(doc(c.firestore(), "episodes/4/picks/victim")));
    await assertSucceeds(writeChipPick("5", "A", true));
    await assertSucceeds(writeChipPick("5", "A"));
    await prepEp(6);
    await assertFails(writeChipPick("6", "A"));
    await assertSucceeds(writeChipPick("6", "B"));
    await prepEp(10);
    await assertSucceeds(writeChipPick("10", "C"));
    await prepEp(14);
    await assertSucceeds(writeChipPick("14", "D"));
    await prepEp(18);
    await assertSucceeds(writeChipPick("18", "E"));

    // Poisoned Chalice stays once per series even across refresh boundary
    const writeChalice = (e, target="victim", shield=false) => {
      const w = writeBatch(playerDb);
      w.set(doc(playerDb, "episodes/" + e + "/picks/plr"), {
        ban: "A",
        kill: "B",
        offer: "",
        original: [],
        removed: 0,
        count: 0,
        chip: "",
        target: "ban",
        token: "",
        last: [],
        stake: 0,
        side: "Faithful",
      });
      w.set(doc(playerDb, "episodes/" + e + "/hidden/plr"), { active: true, target, shield });
      if (shield) w.set(doc(playerDb, "players/plr/chips/S5"), {e});
      w.set(doc(playerDb, "players/plr/chips/S4"), { e });
      return w.commit();
    };
    await prepEp(5);
    await assertFails(writeChalice("5","plr"));
    await assertFails(writeChalice("5","missing"));
    await assertSucceeds(writeChalice("5","victim",true));
    await prepEp(10);
    // A skipped target returns the Chalice but never returns the defensive Shield.
    await assertFails(writeChalice("10","victim",true));
    await env.withSecurityRulesDisabled(async c => {
      await setDoc(doc(c.firestore(),"episodes/5/picks/victim"), {ban:"C"});
    });
    await assertFails(writeChalice("10"));
    await env.withSecurityRulesDisabled(async c => {
      await deleteDoc(doc(c.firestore(),"episodes/5/picks/victim"));
    });
    await assertSucceeds(writeChalice("10"));
  } finally {
    await env.cleanup();
  }
});

test("pre-cast Episode 1 picks and dice seat validation work in firestore.rules", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    const playerDb = env.authenticatedContext("plr").firestore();
    await env.withSecurityRulesDisabled(async (c) => {
      const d = c.firestore();
      await setDoc(doc(d, "config/cast"), { names: [] });
      await setDoc(doc(d, "players/plr"), { uid: "plr", seen: 0 });
      await setDoc(doc(d, "episodes/1"), {
        lock: new Date(Date.now() + 60000),
        final: false,
        closed: true,
        noBan: true,
      });
    });

    const writeEp1 = (overrides = {}) => {
      const w = writeBatch(playerDb);
      w.set(doc(playerDb, "episodes/1/picks/plr"), {
        ban: "",
        kill: "",
        offer: "",
        original: [],
        removed: 4,
        count: 3,
        chip: "",
        target: "ban",
        token: "",
        last: [],
        stake: 0,
        side: "Faithful",
        dice: [2, 9, 17],
        ...overrides,
      });
      w.set(doc(playerDb, "episodes/1/hidden/plr"), { active: false, shield: false, target: "" });
      return w.commit();
    };

    // Pre-cast: valid with dice, valid without dice, rejects duplicate/out-of-range dice or invalid count
    await assertSucceeds(writeEp1({ dice: [2, 9, 17] }));
    await assertSucceeds(writeEp1({ dice: [] }));
    await assertFails(writeEp1({ dice: [2, 2, 17] }));
    await assertFails(writeEp1({ dice: [0, 9, 17] }));
    await assertFails(writeEp1({ dice: [2, 9, 31] }));
    await assertSucceeds(writeEp1({ count: 1, dice: [2] }));
    await assertSucceeds(writeEp1({ count: 2, dice: [2, 9] }));
    await assertFails(writeEp1({ count: 0, dice: [] }));
    await assertFails(writeEp1({ count: 6, dice: [1, 2, 3, 4, 5, 6] }));

    // Post-cast: allows dice-backed pick OR named original picks, rejects empty original + empty dice
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "config/cast"), {
        names: ["Ada", "Bea", "Cal", "Dion"],
        seats: ["Cal", "Ada", "Dion", "Bea"],
      });
    });
    await assertSucceeds(writeEp1({ original: [], dice: [1, 2, 3], count: 3 }));
    await assertSucceeds(
      writeEp1({ original: ["Ada", "Bea", "Cal"], dice: [], count: 3 }),
    );
    await assertFails(writeEp1({ original: [], dice: [], count: 3 }));
  } finally {
    await env.cleanup();
  }
});

test("pre-cast Episode 1 prediction succeeds when config/cast does not exist", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    const playerDb = env.authenticatedContext("plr").firestore();
    await env.withSecurityRulesDisabled(async (c) => {
      const d = c.firestore();
      await setDoc(doc(d, "players/plr"), { uid: "plr", seen: 0 });
      await setDoc(doc(d, "episodes/1"), {
        lock: new Date(Date.now() + 60000),
        final: false,
        closed: true,
        noBan: true,
      });
    });

    const w = writeBatch(playerDb);
    w.set(doc(playerDb, "episodes/1/picks/plr"), {
      ban: "",
      kill: "",
      offer: "",
      original: [],
      removed: 4,
      count: 3,
      chip: "",
      target: "ban",
      token: "",
      last: [],
      stake: 0,
      side: "Faithful",
      dice: [2, 9, 17],
    });
    w.set(doc(playerDb, "episodes/1/hidden/plr"), { active: false, shield: false, target: "" });
    await assertSucceeds(w.commit());
  } finally {
    await env.cleanup();
  }
});

test("optional shield pick field is validated by episode type and cast membership", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    const playerDb = env.authenticatedContext("plr").firestore();
    const future = new Date(Date.now() + 60000);
    await env.withSecurityRulesDisabled(async (c) => {
      const d = c.firestore();
      await setDoc(doc(d, "config/cast"), { names: ["Ada", "Bea", "Cal", "Dion"] });
      await setDoc(doc(d, "players/plr"), { uid: "plr", seen: 0 });
      await setDoc(doc(d, "episodes/1"), { lock: future, final: false, closed: false });
      await setDoc(doc(d, "episodes/2"), { lock: future, final: false, closed: false });
      await setDoc(doc(d, "episodes/3"), { lock: future, final: true, closed: true });
    });

    const writePick = async (e, seen, overrides = {}) => {
      await env.withSecurityRulesDisabled(async (c) => {
        await setDoc(doc(c.firestore(), "players/plr"), { uid: "plr", seen });
      });
      const w = writeBatch(playerDb);
      const data = {
        ban: "Ada",
        kill: e === "3" ? "" : "Bea",
        offer: "",
        original: e === "1" ? ["Ada", "Bea", "Cal"] : [],
        removed: 0,
        count: e === "1" ? 3 : 0,
        chip: "",
        target: "ban",
        token: "",
        last: [],
        stake: 0,
        side: "Faithful",
        ...overrides,
      };
      w.set(doc(playerDb, `episodes/${e}/picks/plr`), data);
      w.set(doc(playerDb, `episodes/${e}/hidden/plr`), { active: false, shield: false, target: "" });
      return w.commit();
    };

    // Regular episode (Ep 2): accepts omitted, empty, or valid cast member; rejects non-cast
    await assertSucceeds(writePick("2", 1));
    await assertSucceeds(writePick("2", 1, { shield: "" }));
    await assertSucceeds(writePick("2", 1, { shield: "Cal" }));
    await assertFails(writePick("2", 1, { shield: "NotInCast" }));

    // Episode 1: accepts omitted or empty; rejects non-empty shield
    await assertSucceeds(writePick("1", 0));
    await assertSucceeds(writePick("1", 0, { shield: "" }));
    await assertFails(writePick("1", 0, { shield: "Cal" }));

    // Final (Ep 3): accepts omitted or empty; rejects non-empty shield
    await assertSucceeds(writePick("3", 2));
    await assertSucceeds(writePick("3", 2, { shield: "" }));
    await assertFails(writePick("3", 2, { shield: "Cal" }));
  } finally {
    await env.cleanup();
  }
});

test("catch-up honour system enforces 1h cutoff, blocks chips/shields/overwrites, and gates approvals", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    await env.clearFirestore();
    const adminDb = env.authenticatedContext("adm").firestore();
    const hostDb = env.authenticatedContext("host").firestore();
    const playerDb = env.authenticatedContext("plr").firestore();
    const otherDb = env.authenticatedContext("oth").firestore();
    const past = new Date(Date.now() - 3600000);
    const soon = new Date(Date.now() + 30 * 60 * 1000); // within 1h of next ep -> closed!
    const later = new Date(Date.now() + 2 * 3600 * 1000); // > 1h before next ep -> open!
    const wayLater = new Date(Date.now() + 24 * 3600 * 1000);

    await env.withSecurityRulesDisabled(async (c) => {
      const d = c.firestore();
      await setDoc(doc(d, "admins/adm"), { ok: true });
      await setDoc(doc(d, "config/cast"), { names: ["Ada", "Bea", "Cal", "Dion"] });
      await setDoc(doc(d, "config/private"), { code: "legacy-code-1234", honourCatchUp: false });
      await setDoc(doc(d, "episodes/1"), { lock: past, final: false, closed: false });
      await setDoc(doc(d, "episodes/2"), { lock: later, final: false, closed: false });
      await setDoc(doc(d, "episodes/3"), { lock: wayLater, final: true, closed: true });
      await setDoc(doc(d, "results/1"), { ban: ["Ada"], kill: ["Bea"] });
      await setDoc(doc(d, "players/plr"), { uid: "plr", seen: 0 });
      await setDoc(doc(d, "players/oth"), { uid: "oth", seen: 0 });
      await setDoc(doc(d, "accounts/plr"), { id: "plr", code: "legacy-code-1234" });
      await setDoc(doc(d, "accounts/oth"), { id: "oth", code: "legacy-code-1234" });
      await setDoc(doc(d, "leagues/l1"), {
        name: "Honour League",
        code: "league-code-1234",
        hostUid: "host",
        hostName: "host",
        created: new Date(),
        honourCatchUp: true,
      });
      await setDoc(doc(d, "leagues/l1/hosts/host"), { role: "host" });
      await setDoc(doc(d, "leagues/l1/players/host"), { uid: "host", seen: 0 });
      await setDoc(doc(d, "leagues/l1/players/plr"), { uid: "plr", seen: 0 });
    });

    const basePick = (overrides = {}) => ({
      ban: "Ada",
      kill: "Bea",
      offer: "",
      original: ["Ada", "Bea", "Cal"],
      removed: 2,
      count: 3,
      chip: "",
      target: "ban",
      token: "",
      last: [],
      stake: 0,
      side: "Faithful",
      ...overrides,
    });
    const batchPick = (db, prefix, p, hidden = { active: false, shield: false, target: "" }) => {
      const w = writeBatch(db);
      w.set(doc(db, `${prefix}/picks/plr`), p);
      w.set(doc(db, `${prefix}/hidden/plr`), hidden);
      return w.commit();
    };

    // Legacy disabled -> rejected
    await assertFails(batchPick(playerDb, "episodes/1", basePick({ catchUp: true })));
    // Enable legacy honourCatchUp
    await assertSucceeds(updateDoc(doc(adminDb, "config/private"), { honourCatchUp: true }));
    // Must mark catchUp: true after lock, no chips, no Safe Passage
    await assertFails(batchPick(playerDb, "episodes/1", basePick({ catchUp: false })));
    await assertFails(batchPick(playerDb, "episodes/1", basePick({ catchUp: true, chip: "Dagger", token: "A0" })));
    await assertFails(batchPick(playerDb, "episodes/1", basePick({ catchUp: true }), { active: false, shield: true, target: "" }));
    // Results remain spoiler-protected while seen == 0
    await assertFails(getDoc(doc(playerDb, "results/1")));
    // Valid catch-up pick succeeds, and can be updated while still catchUp
    await assertSucceeds(batchPick(playerDb, "episodes/1", basePick({ catchUp: true })));
    await assertSucceeds(batchPick(playerDb, "episodes/1", basePick({ catchUp: true, ban: "Cal" })));
    // Cannot overwrite an on-time pick during catch-up
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "episodes/1/picks/plr"), basePick());
    });
    await assertFails(batchPick(playerDb, "episodes/1", basePick({ catchUp: true, ban: "Dion" })));

    // Within 1 hour of Episode 2 -> catch-up closed
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "episodes/2"), { lock: soon, final: false, closed: false });
    });
    await assertFails(batchPick(playerDb, "leagues/l1/episodes/1", basePick({ catchUp: true })));

    // Reopen Episode 2 (> 1h away) -> multi-league catch-up works, Final blocked
    await env.withSecurityRulesDisabled(async (c) => {
      await setDoc(doc(c.firestore(), "episodes/2"), { lock: later, final: false, closed: false });
    });
    await assertSucceeds(batchPick(playerDb, "leagues/l1/episodes/1", basePick({ catchUp: true })));
    // Non-host cannot approve catch-up; host and admin can
    await assertFails(setDoc(doc(playerDb, "leagues/l1/catchup/1_plr"), { ep: "1", player: "plr", approved: true }));
    await assertSucceeds(setDoc(doc(hostDb, "leagues/l1/catchup/1_plr"), { ep: "1", player: "plr", approved: true }));
    await assertSucceeds(setDoc(doc(adminDb, "catchup/1_plr"), { ep: "1", player: "plr", approved: true }));
    await assertFails(setDoc(doc(otherDb, "catchup/1_plr"), { ep: "1", player: "plr", approved: true }));
    // Non-host cannot toggle honourCatchUp on league; host can
    await assertFails(updateDoc(doc(playerDb, "leagues/l1"), { honourCatchUp: false }));
    await assertSucceeds(updateDoc(doc(hostDb, "leagues/l1"), { honourCatchUp: false }));
  } finally {
    await env.cleanup();
  }
});

test("buildPickPayload output matches Firestore pick rules for Ep 2 no-chip and target chips", async () => {
  const env = await initializeTestEnvironment({
    projectId: "demo-trust",
    firestore: { rules: readFileSync("firestore.rules", "utf8") },
  });
  try {
    const db = env.authenticatedContext("plr").firestore();
    const openEp = { id: "2", final: false, closed: false, noBan: false };
    await env.withSecurityRulesDisabled(async (c) => {
      const d = c.firestore();
      await setDoc(doc(d, "config/cast"), { names: ["Alice", "Bob", "Cal"] });
      await setDoc(doc(d, "episodes/2"), {
        lock: new Date(Date.now() + 3600000),
        final: false,
        closed: false,
      });
      await setDoc(doc(d, "accounts/plr"), {
        id: "plr",
        leagueId: "l1",
        leagues: { l1: { id: "plr" } },
      });
      await setDoc(doc(d, "leagues/l1/players/plr"), {
        uid: "plr",
        seen: 1,
        joined: new Date(),
      });
    });

    const toFirestorePick = (row) => {
      const { personalShield: _s, catchUp: _c, ...rest } = row;
      return { ...rest, token: row.chip === "Dagger" ? "A0" : "" };
    };
    const saveBatch = (row, chipToken = "") => {
      const w = writeBatch(db);
      w.set(doc(db, "leagues/l1/episodes/2/picks/plr"), toFirestorePick(row));
      w.set(doc(db, "leagues/l1/episodes/2/hidden/plr"), {
        active: false,
        target: "",
        shield: Boolean(row.personalShield),
      });
      if (chipToken) {
        w.set(doc(db, "leagues/l1/players/plr/chips/" + chipToken), { e: "2" });
      }
      return w.commit();
    };

    // Ep 2 no-chip (late arrival) succeeds directly from buildPickPayload
    const latePick = buildPickPayload(openEp, {
      ban: "Alice",
      kill: "Bob",
      removed: "2",
    });
    assert.equal(latePick.target, "ban");
    await assertSucceeds(saveBatch(latePick));

    // Dagger with blank target (before popup choice) is rejected by Firestore rules
    const unchosenDagger = buildPickPayload(openEp, {
      ban: "Alice",
      kill: "Bob",
      chip: "Dagger",
    });
    assert.equal(unchosenDagger.target, "");
    await assertFails(saveBatch(unchosenDagger, "A0"));

    // Once target is finalised (or picked in popup), Firestore accepts it
    await assertSucceeds(saveBatch(finalizePickTarget({ ...unchosenDagger }), "A0"));
    await assertSucceeds(
      saveBatch(
        buildPickPayload(openEp, {
          ban: "Alice",
          kill: "Bob",
          chip: "Dagger",
          target: "kill",
        }),
        "A0",
      ),
    );
  } finally {
    await env.cleanup();
  }
});

