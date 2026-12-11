"use strict";

// Core logic, with Firestore / Messaging injected so it can be unit-tested.

const LOOKBACK_MS = 24 * 60 * 60 * 1000; // never send reminders older than 24h
const BATCH_LIMIT = 300;
const PARALLEL = 20;

const INVALID_TOKEN_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
  // NOTE: "messaging/invalid-argument" is deliberately NOT here: it can also mean
  // a bad payload, which would wrongly delete every valid device of the user.
]);

/**
 * Atomically claims a due reminder so it can only ever be sent once, even if
 * two scheduler runs overlap. Returns the reminder data, or null when it was
 * deleted, edited into the future, or already handled.
 */
async function claimReminder(db, FieldValue, ref, nowMs) {
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return null; // deleted: nothing to send

    const data = snap.data();
    if (data.notified !== false) return null; // already sent / skipped
    if (!data.fireAt || data.fireAt.toMillis() > nowMs) return null; // edited to later

    tx.update(ref, { notified: true, notifiedAt: FieldValue.serverTimestamp() });
    return data;
  });
}

async function sendToDevices(db, messaging, uid, reminderId, data) {
  const devices = await db.collection(`users/${uid}/devices`).get();
  if (devices.empty) return { sent: 0, removed: 0 };

  const tokens = devices.docs.map((d) => d.id);
  const message = {
    tokens,
    // Data-only: the service worker decides how to display it.
    data: {
      type: "reminder",
      reminderId,
      title: "Reminder",
      body: String(data.title || "").slice(0, 200),
      dateTime: String(data.dateTime || ""),
    },
    webpush: { headers: { Urgency: "high", TTL: "3600" } },
    android: { priority: "high", ttl: 3600 * 1000 },
  };

  const response = await messaging.sendEachForMulticast(message);

  // Drop tokens FCM says are dead so we stop trying them.
  const dead = [];
  let transientFailures = 0;
  response.responses.forEach((result, index) => {
    if (result.success) return;
    if (INVALID_TOKEN_CODES.has(result.error?.code)) {
      dead.push(devices.docs[index].ref);
    } else {
      transientFailures += 1;
    }
  });
  // Cleanup problems must never make us think the notification was not sent.
  await Promise.allSettled(dead.map((ref) => ref.delete()));

  return {
    sent: response.successCount,
    removed: dead.length,
    // Nothing was delivered and at least one failure may be temporary.
    retry: response.successCount === 0 && transientFailures > 0,
  };
}

async function processDueReminders({ db, messaging, FieldValue, Timestamp, now = Date.now(), log = console }) {
  const due = await db
    .collectionGroup("reminders")
    .where("notified", "==", false)
    .where("fireAt", "<=", Timestamp.fromMillis(now))
    .where("fireAt", ">=", Timestamp.fromMillis(now - LOOKBACK_MS))
    .limit(BATCH_LIMIT)
    .get();

  const stats = { found: due.size, claimed: 0, sent: 0 };

  const docs = due.docs;
  for (let i = 0; i < docs.length; i += PARALLEL) {
    await Promise.all(
      docs.slice(i, i + PARALLEL).map(async (docSnap) => {
        let claimed = false;
       let retry;
        try {
          const data = await claimReminder(db, FieldValue, docSnap.ref, now);
          if (!data) return;
          claimed = true;
          stats.claimed += 1;

          const uid = docSnap.ref.parent.parent.id;
          const result = await sendToDevices(db, messaging, uid, docSnap.id, data);
          stats.sent += result.sent;
          retry = result.retry;
        } catch (error) {
          log.error(`Reminder ${docSnap.ref.path} failed:`, error);
          retry = claimed; // FCM / Firestore error before anything was delivered
        }

        // Nothing was delivered because of a temporary problem: release the claim
        // so the next minute's run tries again (still limited by LOOKBACK_MS).
        if (claimed && retry) {
          try {
            await docSnap.ref.update({ notified: false });
          } catch (error) {
            log.error(`Could not release ${docSnap.ref.path}:`, error);
          }
        }
      })
    );
  }

  return stats;
}

module.exports = { processDueReminders, claimReminder, sendToDevices, LOOKBACK_MS };
