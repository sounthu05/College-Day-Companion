import { useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import SegmentedTabs from "../../components/SegmentedTabs";
import Badge from "../../components/Badge";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";
import useNow from "../../hooks/useNow";
import {
  MONTHS,
  WEEKDAYS_SHORT,
  addDays,
  formatDate,
  formatLongDate,
  formatTime,
  monthGrid,
  parseISO,
  toISO,
  weekDates,
} from "../../utils/dates";
import { classesForDate } from "../../utils/schedule";

// test / assignment / viva / guest are the "teaching activities": they also
// appear under Plan > Tomorrow for the next two weeks.
const EVENT_TYPES = {
  event: { label: "Event", tone: "primary" },
  meeting: { label: "Meeting", tone: "amber" },
  exam: { label: "Exam", tone: "rose" },
  deadline: { label: "Deadline", tone: "pink" },
  holiday: { label: "Holiday", tone: "green" },
  test: { label: "Test", tone: "rose" },
  assignment: { label: "Assignment", tone: "amber" },
  viva: { label: "Viva", tone: "pink" },
  guest: { label: "Guest lecture", tone: "green" },
};

export default function CalendarPage() {
  const { timetable, subjects, events, reminders, actions } = useTeacherData();
  const { notify } = useToast();
  const now = useNow();
  const todayIso = toISO(now);

  const [view, setView] = useState("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [selectedIso, setSelectedIso] = useState(() => toISO(new Date()));
  const [form, setForm] = useState({ title: "", type: "event", time: "", subjectId: "" });

  const eventsByDate = useMemo(() => {
    const map = {};
    events.forEach((event) => {
      if (!map[event.date]) map[event.date] = [];
      map[event.date].push(event);
    });
    Object.values(map).forEach((list) =>
      list.sort((a, b) => (a.time || "").localeCompare(b.time || ""))
    );
    return map;
  }, [events]);

  const classesOn = (date) => classesForDate(timetable, subjects, date);

  function shift(direction) {
    setCursor((old) =>
      view === "month"
        ? new Date(old.getFullYear(), old.getMonth() + direction, 1)
        : addDays(old, direction * 7)
    );
  }

  function goToday() {
    const today = new Date();
    setCursor(today);
    setSelectedIso(toISO(today));
  }

  function changeView(next) {
    setView(next);
    setCursor(parseISO(selectedIso) || new Date());
  }

  function selectDay(date) {
    setSelectedIso(toISO(date));
    if (view === "month" && date.getMonth() !== cursor.getMonth()) {
      setCursor(new Date(date.getFullYear(), date.getMonth(), 1));
    }
  }

  async function addEvent(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return notify("Please enter an event title.", "warn");
    await actions.addEvent({
      title,
      type: form.type,
      date: selectedIso,
      time: form.time,
      subjectId: form.subjectId,
    });
    setForm({ title: "", type: "event", time: "", subjectId: "" });
    notify("Event added");
  }

  async function removeEvent(item) {
    await actions.deleteEvent(item.id);
    notify("Event deleted");
  }

  const selectedDate = parseISO(selectedIso) || now;
  const dayClasses = classesOn(selectedDate);
  const dayEvents = eventsByDate[selectedIso] || [];
  const dayReminders = reminders
    .filter((r) => r.date === selectedIso)
    .sort((a, b) => a.time.localeCompare(b.time));

  const week = weekDates(cursor);
  const title =
    view === "month"
      ? `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}`
      : `${formatDate(toISO(week[0]), { day: "numeric", month: "short" })} – ${formatDate(toISO(week[6]), {
          day: "numeric",
          month: "short",
          year: "numeric",
        })}`;

  function renderMonthCell(cell) {
    const classes = classesOn(cell.date);
    const list = eventsByDate[cell.iso] || [];
    const shown = list.slice(0, 2);
    const label = `${formatLongDate(cell.date)}: ${classes.length} classes, ${list.length} events`;

    return (
      <button
        type="button"
        key={cell.iso}
        className={`ta-cal-cell ${cell.inMonth ? "" : "muted"} ${cell.iso === todayIso ? "today" : ""} ${
          cell.iso === selectedIso ? "selected" : ""
        }`}
        onClick={() => selectDay(cell.date)}
        aria-label={label}
        aria-pressed={cell.iso === selectedIso}
      >
        <span className="ta-cal-date">{cell.day}</span>
        <span className="ta-cal-chips">
          {classes.length > 0 && (
            <span className="ta-chip ta-tone-primary">
              {classes.length} {classes.length === 1 ? "class" : "classes"}
            </span>
          )}
          {shown.map((item) => (
            <span key={item.id} className={`ta-chip ta-tone-${EVENT_TYPES[item.type]?.tone || "primary"}`}>
              {item.title}
            </span>
          ))}
          {list.length > shown.length && <span className="ta-cal-more">+{list.length - shown.length} more</span>}
        </span>
        <span className="ta-cal-dots">
          {classes.length > 0 && <span className="ta-dot ta-tone-primary" />}
          {list.map((item) => (
            <span key={item.id} className={`ta-dot ta-tone-${EVENT_TYPES[item.type]?.tone || "primary"}`} />
          ))}
        </span>
      </button>
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="PLAN YOUR DAYS"
        title="Calendar"
        subtitle="Your teaching schedule and events in one place."
        icon={CalendarDays}
      />

      <div className={view === "month" ? "ta-grid-split" : "ta-stack"}>
        <section className="card page-card">
          <div className="ta-cal-toolbar">
            <div className="ta-cal-nav">
              <button type="button" className="ta-icon-btn" onClick={() => shift(-1)} aria-label={view === "month" ? "Previous month" : "Previous week"}>
                <ChevronLeft size={18} />
              </button>
              <h2 aria-live="polite">{title}</h2>
              <button type="button" className="ta-icon-btn" onClick={() => shift(1)} aria-label={view === "month" ? "Next month" : "Next week"}>
                <ChevronRight size={18} />
              </button>
              <button type="button" className="edit-btn" onClick={goToday}>
                Today
              </button>
            </div>
            <SegmentedTabs
              label="Calendar view"
              value={view}
              onChange={changeView}
              options={[
                { value: "month", label: "Month" },
                { value: "week", label: "Week" },
              ]}
            />
          </div>

          {view === "month" ? (
            <div className="ta-cal-grid">
              {WEEKDAYS_SHORT.map((day) => (
                <span className="ta-cal-weekday" key={day}>
                  {day}
                </span>
              ))}
              {monthGrid(cursor.getFullYear(), cursor.getMonth()).map(renderMonthCell)}
            </div>
          ) : (
            <div className="ta-week">
              {week.map((date) => {
                const iso = toISO(date);
                const classes = classesOn(date);
                const list = eventsByDate[iso] || [];
                return (
                  <div
                    key={iso}
                    className={`ta-week-col ${iso === todayIso ? "today" : ""} ${iso === selectedIso ? "selected" : ""}`}
                  >
                    <button type="button" className="ta-week-head" onClick={() => selectDay(date)} aria-pressed={iso === selectedIso}>
                      <strong>{WEEKDAYS_SHORT[(date.getDay() + 6) % 7]}</strong>
                      <small>{formatDate(iso, { day: "numeric", month: "short" })}</small>
                    </button>
                    {classes.map((c) => (
                      <div className="ta-week-item ta-tone-primary" key={c.key}>
                        {c.subject?.name}
                        <small>
                          {formatTime(c.start)}
                          {c.classGroup ? ` · ${c.classGroup}` : ""}
                        </small>
                      </div>
                    ))}
                    {list.map((item) => (
                      <div className={`ta-week-item ta-tone-${EVENT_TYPES[item.type]?.tone || "primary"}`} key={item.id}>
                        {item.title}
                        {item.time && <small>{formatTime(item.time)}</small>}
                      </div>
                    ))}
                    {classes.length === 0 && list.length === 0 && <span className="ta-muted">Free</span>}
                  </div>
                );
              })}
            </div>
          )}

          <div className="ta-legend" aria-label="Legend">
            <span>
              <i className="ta-dot ta-tone-primary" /> Classes
            </span>
            {Object.entries(EVENT_TYPES)
              .filter(([key]) => key !== "event")
              .map(([key, { label, tone }]) => (
                <span key={key}>
                  <i className={`ta-dot ta-tone-${tone}`} /> {label}
                </span>
              ))}
          </div>
        </section>

        <aside className="card page-card ta-detail" aria-label="Selected day">
          <h2>{formatLongDate(selectedDate)}</h2>

          <p className="ta-subhead">Teaching schedule ({dayClasses.length})</p>
          {dayClasses.length === 0 && <p className="ta-muted">No classes this day.</p>}
          {dayClasses.map((c) => (
            <div className="timetable-row" key={c.key}>
              <span>
                {formatTime(c.start)} · {c.subject?.name}
              </span>
              <small>
                {[c.classGroup, c.room].filter(Boolean).join(" · ")}
              </small>
            </div>
          ))}

          <p className="ta-subhead">Events ({dayEvents.length})</p>
          {dayEvents.length === 0 && <p className="ta-muted">No events.</p>}
          {dayEvents.map((item) => (
            <div className="timetable-row" key={item.id}>
              <span>
                <Badge tone={EVENT_TYPES[item.type]?.tone}>{EVENT_TYPES[item.type]?.label}</Badge>
                {item.title}
                {item.subjectId ? ` · ${subjects.find((s) => s.id === item.subjectId)?.name || ""}` : ""}
                {item.time && ` · ${formatTime(item.time)}`}
              </span>
              <button
                type="button"
                className="icon-button"
                style={{ opacity: 1 }}
                onClick={() => removeEvent(item)}
                aria-label={`Delete event ${item.title}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}

          {dayReminders.length > 0 && (
            <>
              <p className="ta-subhead">Reminders</p>
              {dayReminders.map((r) => (
                <div className="timetable-row" key={r.id}>
                  <span className={r.done ? "completed" : ""}>{r.title}</span>
                  <small>{formatTime(r.time)}</small>
                </div>
              ))}
            </>
          )}

          <p className="ta-subhead">Add an event on this day</p>
          <form className="ta-form" onSubmit={addEvent} style={{ marginBottom: 0 }}>
            <label className="ta-field ta-field-full">
              <span>Title</span>
              <input value={form.title} onChange={(e) => setForm((o) => ({ ...o, title: e.target.value }))} placeholder="e.g. Lab inspection" maxLength={60} />
            </label>
            <label className="ta-field">
              <span>Type</span>
              <select value={form.type} onChange={(e) => setForm((o) => ({ ...o, type: e.target.value }))}>
                {Object.entries(EVENT_TYPES).map(([value, { label }]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="ta-field">
              <span>Subject (optional)</span>
              <select value={form.subjectId} onChange={(e) => setForm((o) => ({ ...o, subjectId: e.target.value }))}>
                <option value="">General</option>
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="ta-field">
              <span>Time (optional)</span>
              <input type="time" value={form.time} onChange={(e) => setForm((o) => ({ ...o, time: e.target.value }))} />
            </label>
            <div className="ta-form-actions">
              <button className="add-btn" type="submit">
                <Plus size={16} /> Add event
              </button>
            </div>
          </form>
        </aside>
      </div>
    </>
  );
}
