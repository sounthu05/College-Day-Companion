// Local id for mock records. When Firestore is connected, the document id
// replaces this (addDoc / doc().id).
export const makeId = () =>
  `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
