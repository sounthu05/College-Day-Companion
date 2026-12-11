import { useState } from "react";
import { CalendarCheck, Plus, Sunrise, Trash2 } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import Badge from "../../components/Badge";
import ProgressBar from "../../components/ProgressBar";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";
import useNow from "../../hooks/useNow";
import { addDays, daysBetween, formatLongDate, formatTime, relativeDay, toISO } from "../../utils/dates";
import { classesForDate, lessonTitle, subjectName } from "../../utils/schedule";

// Teaching activities are calendar events (see Calendar) of these types.
const ACTIVITY_TYPES = {
  test: { label: "Test", tone: "rose" },
  assignment: { label: "Assignment", tone: "amber" },
  viva: { label: "Viva", tone: "pink" },
  guest: { label: "Guest lecture", tone: "green" },
};

export default function TomorrowPrepPage({ embedded = false }) {
  const { subjects, timetable, prepItems, prepared, events, actions } = useTeacherData();
  const { notify } = useToast();
  const now = useNow();
  const tomorrow = addDays(now, 1);
  const todayIso = toISO(now);

  const [newItem, setNewItem] = useState("");

  const lessons = classesForDate(timetable, subjects, tomorrow);
  const lessonsDone = lessons.filter((c) => prepared[c.key]).length;
  const itemsDone = prepItems.filter((i) => i.done).length;
  const totalSteps = lessons.length + prepItems.length;
  const percent = totalSteps ? Math.round(((lessonsDone + itemsDone) / totalSteps) * 100) : 0;

  const upcoming = events
    .filter((a) => {
      if (!ACTIVITY_TYPES[a.type]) return false;
      const diff = daysBetween(todayIso, a.date);
      return diff >= 0 && diff <= 14;
    })
    .sort((a, b) => a.date.localeCompare(b.date));

  async function addItem(event) {
    event.preventDefault();
    const title = newItem.trim();
    if (!title) return notify("Please enter a checklist item.", "warn");
    if (prepItems.some((i) => i.title.toLowerCase() === title.toLowerCase())) {
      return notify("This item is already in your checklist!", "warn");
    }
    await actions.addPrepItem(title);
    setNewItem("");
    notify("Item added");
  }

  return (
    <>
      {embedded ? (
        <p className="ta-muted" style={{ margin: "0 0 14px" }}>
          {formatLongDate(tomorrow)}
        </p>
      ) : (
        <PageHeader
          eyebrow="GET READY"
          title="Tomorrow's Preparation"
          subtitle={formatLongDate(tomorrow)}
          icon={Sunrise}
        />
      )}

      <section className="card page-card">
        <div className="ta-card-title-row">
          <h2>Overall readiness</h2>
          <span className="task-count">{percent}% ready</span>
        </div>
        <ProgressBar value={percent} label="Preparation progress" />
        <p className="ta-muted" style={{ marginTop: 8 }}>
          {lessonsDone}/{lessons.length} lessons prepared · {itemsDone}/{prepItems.length} checklist items done
        </p>
      </section>

      <div className="ta-grid-2">
        <section className="card page-card">
          <h2>Lessons to prepare ({lessons.length})</h2>
          {lessons.length === 0 && (
            <p className="empty-message">No classes tomorrow. Nothing to prepare for teaching.</p>
          )}
          {lessons.map((c) => (
            <div className={`ta-schedule-item ${prepared[c.key] ? "is-done" : ""}`} key={c.key}>
              <div className="ta-time">
                {formatTime(c.start)}
                <small>{c.room}</small>
              </div>
              <div className="ta-schedule-main">
                <strong>{lessonTitle(c)}</strong>
                <small>
                  {c.subject?.name} · {c.classGroup} · {c.type}
                </small>
                {(c.materials || []).length > 0 && (
                  <small>Bring: {c.materials.join(", ")}</small>
                )}
              </div>
              <label className="ta-row-meta" style={{ cursor: "pointer" }}>
                <input
                  type="checkbox"
                  checked={Boolean(prepared[c.key])}
                  onChange={() => actions.toggleLessonPrepared(c.key)}
                  aria-label={`Mark "${lessonTitle(c)}" as prepared`}
                />
                <span className="ta-muted">Ready</span>
              </label>
            </div>
          ))}
        </section>

        <section className="card page-card">
          <h2>Preparation checklist</h2>
          <div className="checklist-box">
            {prepItems.map((item) => (
              <div className="checklist-row" key={item.id}>
                <label>
                  <input type="checkbox" checked={item.done} onChange={() => actions.togglePrepItem(item.id)} />
                  <span className={item.done ? "completed" : ""}>{item.title}</span>
                </label>
                <span className="row-actions">
                  <button
                    type="button"
                    className="icon-button"
                    onClick={() => {
                      actions.deletePrepItem(item.id);
                      notify("Item deleted");
                    }}
                    aria-label={`Delete ${item.title}`}
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              </div>
            ))}
            {prepItems.length === 0 && <p className="empty-message">Your checklist is empty.</p>}
            <form className="inline-add" onSubmit={addItem}>
              <input
                value={newItem}
                onChange={(e) => setNewItem(e.target.value)}
                placeholder="Add checklist item..."
                aria-label="New preparation item"
              />
              <button className="add-btn" type="submit" aria-label="Add checklist item">
                <Plus size={16} />
              </button>
            </form>
          </div>
        </section>
      </div>

      <section className="card page-card">
        <h2>
          <CalendarCheck size={19} /> Upcoming teaching activities
        </h2>
        {upcoming.length === 0 && (
          <p className="empty-message">
            No tests, assignments, vivas or guest lectures in the next two weeks. Add them in the Calendar.
          </p>
        )}
        {upcoming.map((a) => (
          <div className="ta-schedule-item" key={a.id} style={{ gridTemplateColumns: "96px minmax(0,1fr) auto" }}>
            <div className="ta-time">{relativeDay(a.date, todayIso)}</div>
            <div className="ta-schedule-main">
              <strong>{a.title}</strong>
              <small>{subjectName(subjects, a.subjectId)}</small>
            </div>
            <Badge tone={ACTIVITY_TYPES[a.type].tone}>{ACTIVITY_TYPES[a.type].label}</Badge>
          </div>
        ))}
      </section>
    </>
  );
}
