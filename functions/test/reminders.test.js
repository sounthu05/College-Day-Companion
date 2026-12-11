"use strict";
// Run with: node test/reminders.test.js   (no dependencies needed)

const assert = require("node:assert/strict");
const { processDueReminders } = require("../reminders");

// ---- tiny in-memory Firestore fake -------------------------------------
const ts = (ms) => ({ toMillis: () => ms, ms });
const Timestamp = { fromMillis: ts };
const FieldValue = { serverTimestamp: () => "SERVER_TS" };

function makeDb(initial) {
  const store = new Map(Object.entries(initial)); // path -> data

  const refFor = (path) => ({
    path,
    id: path.split("/").pop(),
    parent: { parent: { id: path.split("/")[1] } },
    delete: async () => void store.delete(path),
    update: async (patch) => void store.set(path, { ...store.get(path), ...patch }),
  });
  const snapFor = (path) => ({
    exists: store.has(path),
    id: path.split("/").pop(),
    ref: refFor(path),
    data: () => store.get(path),
  });

  return {
    store,
    collectionGroup: () => ({
      _f: [],
      where(field, op, value) {
        this._f.push([field, op, value]);
        return this;
      },
      limit() {
        return this;
      },
      async get() {
        const docs = [...store.keys()]
          .filter((p) => /^users\/[^/]+\/reminders\/[^/]+$/.test(p))
          .filter((p) =>
            this._f.every(([field, op, value]) => {
              const v = store.get(p)[field];
              if (op === "==") return v === value;
              const a = v && v.toMillis ? v.toMillis() : undefined;
              if (a === undefined) return false;
              return op === "<=" ? a <= value.toMillis() : a >= value.toMillis();
            })
          )
          .map(snapFor);
        return { docs, size: docs.length };
      },
    }),
    collection: (path) => ({
      async get() {
        const docs = [...store.keys()]
          .filter((p) => p.startsWith(path + "/") && p.split("/").length === path.split("/").length + 1)
          .map(snapFor);
        return { docs, empty: docs.length === 0 };
      },
    }),
    runTransaction: async (fn) =>
      fn({
        get: async (ref) => snapFor(ref.path),
        update: (ref, patch) => store.set(ref.path, { ...store.get(ref.path), ...patch }),
      }),
  };
}

function makeMessaging(failTokens = []) {
  const calls = [];
  return {
    calls,
    async sendEachForMulticast(message) {
      calls.push(message);
      const responses = message.tokens.map((t) =>
        failTokens.includes(t)
          ? { success: false, error: { code: "messaging/registration-token-not-registered" } }
          : { success: true }
      );
      return { responses, successCount: responses.filter((r) => r.success).length };
    },
  };
}

const NOW = 1_800_000_000_000;
const MIN = 60_000;
const run = (db, messaging, now = NOW) =>
  processDueReminders({ db, messaging, FieldValue, Timestamp, now, log: { error: console.error } });

(async () => {
  // 1. Due reminder -> sent to ALL devices of that user only, exactly once.
  {
    const db = makeDb({
      "users/A/reminders/r1": { title: "Exam", dateTime: "x", notified: false, fireAt: ts(NOW - MIN) },
      "users/A/devices/tokA1": { token: "tokA1" },
      "users/A/devices/tokA2": { token: "tokA2" },
      "users/B/devices/tokB1": { token: "tokB1" },
    });
    const messaging = makeMessaging();

    const first = await run(db, messaging);
    assert.equal(first.claimed, 1);
    assert.equal(messaging.calls.length, 1);
    assert.deepEqual(messaging.calls[0].tokens.sort(), ["tokA1", "tokA2"]); // never B's device
    assert.equal(messaging.calls[0].data.body, "Exam");
    assert.equal(db.store.get("users/A/reminders/r1").notified, true);

    await run(db, messaging, NOW + MIN); // next scheduler tick
    assert.equal(messaging.calls.length, 1, "no duplicate notification");
    console.log("ok  sends once to all of the owner's devices only");
  }

  // 2. Not yet due / already notified / too old -> not sent.
  {
    const db = makeDb({
      "users/A/reminders/future": { title: "f", notified: false, fireAt: ts(NOW + 5 * MIN) },
      "users/A/reminders/done": { title: "d", notified: true, fireAt: ts(NOW - MIN) },
      "users/A/reminders/stale": { title: "s", notified: false, fireAt: ts(NOW - 48 * 60 * MIN) },
      "users/A/reminders/legacy": { title: "no fireAt yet" },
      "users/A/devices/t": { token: "t" },
    });
    const messaging = makeMessaging();
    await run(db, messaging);
    assert.equal(messaging.calls.length, 0);
    console.log("ok  ignores future, already-sent, stale and un-migrated reminders");
  }

  // 3. Deleted reminder is never sent (deleted before the run).
  {
    const db = makeDb({
      "users/A/reminders/r": { title: "x", notified: false, fireAt: ts(NOW - MIN) },
      "users/A/devices/t": { token: "t" },
    });
    db.store.delete("users/A/reminders/r");
    const messaging = makeMessaging();
    await run(db, messaging);
    assert.equal(messaging.calls.length, 0);
    console.log("ok  deleted reminder sends nothing");
  }

  // 4. Race: deleted / moved to the future between query and claim -> skipped.
  {
    const db = makeDb({
      "users/A/reminders/r": { title: "x", notified: false, fireAt: ts(NOW - MIN) },
      "users/A/devices/t": { token: "t" },
    });
    const realGroup = db.collectionGroup;
    db.collectionGroup = (...a) => {
      const q = realGroup(...a);
      const get = q.get.bind(q);
      q.get = async () => {
        const res = await get();
        db.store.set("users/A/reminders/r", { title: "x", notified: false, fireAt: ts(NOW + 10 * MIN) }); // user edited it
        return res;
      };
      return q;
    };
    const messaging = makeMessaging();
    await run(db, messaging);
    assert.equal(messaging.calls.length, 0);
    console.log("ok  reminder edited to the future after query is not sent");
  }

  // 5. Dead tokens are cleaned up; reminder with no devices is skipped quietly.
  {
    const db = makeDb({
      "users/A/reminders/r": { title: "x", notified: false, fireAt: ts(NOW - MIN) },
      "users/A/devices/good": { token: "good" },
      "users/A/devices/dead": { token: "dead" },
      "users/C/reminders/r": { title: "no devices", notified: false, fireAt: ts(NOW - MIN) },
    });
    const messaging = makeMessaging(["dead"]);
    const stats = await run(db, messaging);
    assert.equal(db.store.has("users/A/devices/dead"), false);
    assert.equal(db.store.has("users/A/devices/good"), true);
    assert.equal(stats.claimed, 2);
    assert.equal(messaging.calls.length, 1);
    console.log("ok  removes dead tokens; no-device users are skipped without error");
  }

  // 6. Temporary FCM failure (nothing delivered) -> claim released, retried next run.
  {
    const db = makeDb({
      "users/A/reminders/r": { title: "x", notified: false, fireAt: ts(NOW - MIN) },
      "users/A/devices/t": { token: "t" },
    });
    const failing = {
      calls: [],
      async sendEachForMulticast(message) {
        this.calls.push(message);
        return {
          responses: message.tokens.map(() => ({ success: false, error: { code: "messaging/internal-error" } })),
          successCount: 0,
        };
      },
    };
    await run(db, failing);
    assert.equal(db.store.get("users/A/reminders/r").notified, false, "released for retry");
    assert.equal(db.store.has("users/A/devices/t"), true, "device kept");

    const messaging = makeMessaging();
    await run(db, messaging, NOW + MIN);
    assert.equal(messaging.calls.length, 1, "delivered on the retry");
    assert.equal(db.store.get("users/A/reminders/r").notified, true);
    await run(db, messaging, NOW + 2 * MIN);
    assert.equal(messaging.calls.length, 1, "and still only once");
    console.log("ok  temporary failure is retried, then sent exactly once");
  }

  // 7. A payload-style error (invalid-argument) must NOT delete the user's devices.
  {
    const db = makeDb({
      "users/A/reminders/r": { title: "x", notified: false, fireAt: ts(NOW - MIN) },
      "users/A/devices/t": { token: "t" },
    });
    const messaging = makeMessaging();
    messaging.sendEachForMulticast = async (m) => ({
      responses: m.tokens.map(() => ({ success: false, error: { code: "messaging/invalid-argument" } })),
      successCount: 0,
    });
    await run(db, messaging);
    assert.equal(db.store.has("users/A/devices/t"), true);
    console.log("ok  invalid-argument does not wipe devices");
  }

  console.log("\nall function tests passed");
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
