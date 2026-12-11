import { useState } from "react";
import { Bell, Pencil, Plus, Trash2 } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import Badge from "../../components/Badge";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";
import useNow from "../../hooks/useNow";
import { formatDate, formatTime, relativeDay, timeOf, toISO } from "../../utils/dates";

const EMPTY_FORM = { title: "", date: "", time: "09:00" };

export default function RemindersPage() {
  const { reminders, actions } = useTeacherData();
  const { notify } = useToast();
  const now = useNow();
  const todayIso = toISO(now);
  const nowStamp = `${todayIso}T${timeOf(now)}`;

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const setField = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function startEdit(reminder) {
    setForm({ title: reminder.title, date: reminder.date, time: reminder.time });
    setEditingId(reminder.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title || !form.date || !form.time) {
      return notify("Enter reminder title, date and time.", "warn");
    }

    const fields = { title, date: form.date, time: form.time };
    if (editingId) {
      await actions.updateReminder(editingId, fields);
      notify("Reminder updated successfully!");
    } else {
      await actions.addReminder(fields);
      notify("Reminder added successfully!");
    }
    resetForm();
  }

  async function remove(reminder) {
    if (editingId === reminder.id) resetForm();
    await actions.deleteReminder(reminder.id);
    notify("Reminder deleted successfully!");
  }

  const stamp = (r) => `${r.date}T${r.time}`;
  const upcoming = reminders
    .filter((r) => !r.done && stamp(r) >= nowStamp)
    .sort((a, b) => stamp(a).localeCompare(stamp(b)));
  const overdue = reminders
    .filter((r) => !r.done && stamp(r) < nowStamp)
    .sort((a, b) => stamp(a).localeCompare(stamp(b)));
  const done = reminders.filter((r) => r.done).sort((a, b) => stamp(b).localeCompare(stamp(a)));

  function renderRow(reminder, state) {
    return (
      <div className="task-item task-page-row" key={reminder.id}>
        <label>
          <input
            type="checkbox"
            checked={reminder.done}
            onChange={() => actions.toggleReminder(reminder.id)}
            aria-label={`Mark "${reminder.title}" as done`}
          />
          <span className={reminder.done ? "completed" : ""}>
            {reminder.title}
            <small>
              {relativeDay(reminder.date, todayIso)} · {formatDate(reminder.date)} · {formatTime(reminder.time)}
            </small>
          </span>
        </label>
        <span className="row-actions">
          {state === "overdue" && <Badge tone="rose">Overdue</Badge>}
          {state === "upcoming" && <Badge tone="primary">Upcoming</Badge>}
          {state === "done" && <Badge tone="green">Done</Badge>}
          <button type="button" className="edit-btn" onClick={() => startEdit(reminder)} aria-label={`Edit ${reminder.title}`}>
            <Pencil size={15} />
          </button>
          <button type="button" className="delete-btn" onClick={() => remove(reminder)} aria-label={`Delete ${reminder.title}`}>
            <Trash2 size={15} />
          </button>
        </span>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="NEVER MISS A THING"
        title="Reminders"
        subtitle="Meetings, deadlines and little things to remember."
        icon={Bell}
      />

      <section className="card page-card">
        <h2>{editingId ? "Edit reminder" : "Add a reminder"}</h2>
        <form className="ta-form" onSubmit={submit}>
          <label className="ta-field ta-field-wide">
            <span>Title</span>
            <input value={form.title} onChange={setField("title")} placeholder="What should I remind you about?" maxLength={80} />
          </label>
          <label className="ta-field">
            <span>Date</span>
            <input type="date" value={form.date} onChange={setField("date")} />
          </label>
          <label className="ta-field">
            <span>Time</span>
            <input type="time" value={form.time} onChange={setField("time")} />
          </label>
          <div className="ta-form-actions">
            <button className="add-btn" type="submit">
              <Plus size={16} /> {editingId ? "Update" : "Add reminder"}
            </button>
            {editingId && (
              <button type="button" className="edit-btn" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="card page-card">
        <h2>Your reminders ({reminders.length})</h2>
        {reminders.length === 0 && <p className="empty-message">No reminders yet. Add your first one above.</p>}

        {overdue.length > 0 && (
          <>
            <p className="ta-group-title">Overdue</p>
            {overdue.map((r) => renderRow(r, "overdue"))}
          </>
        )}
        {upcoming.length > 0 && (
          <>
            <p className="ta-group-title">Upcoming</p>
            {upcoming.map((r) => renderRow(r, "upcoming"))}
          </>
        )}
        {done.length > 0 && (
          <>
            <p className="ta-group-title">Completed</p>
            {done.map((r) => renderRow(r, "done"))}
          </>
        )}
      </section>
    </>
  );
}
