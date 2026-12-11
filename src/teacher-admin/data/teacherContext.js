import { createContext, useContext } from "react";

// Every Teacher page reads its data and calls its actions through this hook.
// The pages never know where the data is stored (Firestore, in this app).
//
// Shape of the value (see FirestoreTeacherDataProvider.jsx):
//   { profile, subjects, timetable, tasks, carry, prepItems, reminders,
//     expenses, events, budgetLimit, taught, prepared,
//     loading, loadError, saveError, dismissSaveError, actions }
//
//   profile = { uid, name, email, photoURL, googleName, customName }
//   `name` is the name to display (custom name if the teacher set one,
//   otherwise the Google name).
//
//   actions: addSubject, updateSubject, deleteSubject, addUnit, toggleUnit,
//   deleteUnit, addClass, deleteClass, addTask, updateTask, deleteTask,
//   toggleTask, addCarryItem, updateCarryItem, deleteCarryItem, toggleCarryItem,
//   resetCarryItems, toggleTaught, toggleLessonPrepared, addPrepItem,
//   deletePrepItem, togglePrepItem, addReminder, updateReminder,
//   deleteReminder, toggleReminder, addExpense, deleteExpense, setBudgetLimit,
//   addEvent, deleteEvent, updateDisplayName, clearAllData
export const TeacherDataContext = createContext(null);

export function useTeacherData() {
  const value = useContext(TeacherDataContext);
  if (!value) {
    throw new Error("useTeacherData must be used inside a Teacher data provider.");
  }
  return value;
}
