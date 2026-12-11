"use strict";

const { onSchedule } = require("firebase-functions/v2/scheduler");
const logger = require("firebase-functions/logger");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue, Timestamp } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");

const { processDueReminders } = require("./reminders");

initializeApp();

// Runs every minute (Cloud Scheduler job is created automatically on deploy).
exports.sendDueReminders = onSchedule(
  {
    schedule: "every 1 minutes",
    timeZone: "Asia/Kolkata",
    maxInstances: 1, // one run at a time
    timeoutSeconds: 120,
    retryCount: 0, // a failed run is simply followed by the next minute's run
  },
  async () => {
    const stats = await processDueReminders({
      db: getFirestore(),
      messaging: getMessaging(),
      FieldValue,
      Timestamp,
      log: logger,
    });

    if (stats.found > 0) logger.info("Due reminders processed", stats);
  }
);
