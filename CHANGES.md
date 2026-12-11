# College Day Companion – update notes

Modified (replace): src/App.jsx, src/App.css, src/dateUtils.js,
public/firebase-messaging-sw.js, functions/reminders.js, functions/test/reminders.test.js
New (create): public/notification-icon.png, test/greeting.test.mjs, CHANGES.md

Deploy:  cd functions && npm install && cd ..
         firebase deploy --only firestore:indexes,functions
