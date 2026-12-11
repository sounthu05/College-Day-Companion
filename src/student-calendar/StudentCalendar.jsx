import { useMemo, useState } from "react";
import { CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, Clock, Plus, Trash2 } from "lucide-react";
import {
  EVENT_TYPES,
  MONTHS,
  WEEKDAYS_SHORT,
  addDays,
  classesForDate,
  formatDate,
  formatLongDate,
  formatTime,
  monthGrid,
  parseISO,
  reminderDate,
  reminderTime,
  toISO,
  weekDates,
} from "./calendarUtils";
import "./student-calendar.css";

// Student Calendar. It looks and behaves like the Teacher Calendar, but it only
// ever receives STUDENT data (users/{uid}/appData/... and users/{uid}/reminders),
// passed in by App.jsx. It never reads or writes any Teacher data.
export default function StudentCalendar({
  timetable,
  subjects,
  events,
  reminders,
  tasks,
  now,
  onAddEvent,
  onDeleteEvent,
  notify,
}) {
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

  const classesOn = (date) => classesForDate(timetable, date);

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

  // Like the other Student pages, the screen updates right away and the save
  // happens in the background (App.jsx shows an error message if it fails).
  function addEvent(submitEvent) {
    submitEvent.preventDefault();
    const title = form.title.trim();
    if (!title) return notify("Please enter an event title.", "warn");
    onAddEvent({
      title,
      type: form.type,
      date: selectedIso,
      time: form.time,
      subjectId: form.subjectId,
    });
    setForm({ title: "", type: "event", time: "", subjectId: "" });
    notify("Event added");
    return undefined;
  }

  const selectedDate = parseISO(selectedIso) || now;
  const dayClasses = classesOn(selectedDate);
  const dayEvents = eventsByDate[selectedIso] || [];
  const dayReminders = reminders
    .filter((r) => reminderDate(r) === selectedIso)
    .sort((a, b) => reminderTime(a).localeCompare(reminderTime(b)));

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
        className={`sc-cal-cell ${cell.inMonth ? "" : "muted"} ${cell.iso === todayIso ? "today" : ""} ${
          cell.iso === selectedIso ? "selected" : ""
        }`}
        onClick={() => selectDay(cell.date)}
        aria-label={label}
        aria-pressed={cell.iso === selectedIso}
      >
        <span className="sc-cal-date">{cell.day}</span>
        <span className="sc-cal-chips">
          {classes.length > 0 && (
            <span className="sc-chip sc-tone-primary">
              {classes.length} {classes.length === 1 ? "class" : "classes"}
            </span>
          )}
          {shown.map((item) => (
            <span key={item.id} className={`sc-chip sc-tone-${EVENT_TYPES[item.type]?.tone || "primary"}`}>
              {item.title}
            </span>
          ))}
          {list.length > shown.length && <span className="sc-cal-more">+{list.length - shown.length} more</span>}
        </span>
        <span className="sc-cal-dots">
          {classes.length > 0 && <span className="sc-dot sc-tone-primary" />}
          {list.map((item) => (
            <span key={item.id} className={`sc-dot sc-tone-${EVENT_TYPES[item.type]?.tone || "primary"}`} />
          ))}
        </span>
      </button>
    );
  }

  return (
    <>
      <header className="page-header">
        <div>
          <span className="date-label">PLAN YOUR DAYS</span>
          <h1>Calendar</h1>
          <p>Your classes, events and reminders in one place.</p>
        </div>
        <CalendarDays size={30} />
      </header>

      <div className={view === "month" ? "sc-grid-split" : "sc-stack"}>
        <section className="card page-card">
          <div className="sc-cal-toolbar">
            <div className="sc-cal-nav">
              <button
                type="button"
                className="sc-icon-btn"
                onClick={() => shift(-1)}
                aria-label={view === "month" ? "Previous month" : "Previous week"}
              >
                <ChevronLeft size={18} />
              </button>
              <h2 aria-live="polite">{title}</h2>
              <button
                type="button"
                className="sc-icon-btn"
                onClick={() => shift(1)}
                aria-label={view === "month" ? "Next month" : "Next week"}
              >
                <ChevronRight size={18} />
              </button>
              <button type="button" className="edit-btn" onClick={goToday}>
                Today
              </button>
            </div>
            <div className="sc-tabs" role="group" aria-label="Calendar view">
              {[
                { value: "month", label: "Month" },
                { value: "week", label: "Week" },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className="sc-tab"
                  aria-pressed={view === option.value}
                  onClick={() => changeView(option.value)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {view === "month" ? (
            <div className="sc-cal-grid">
              {WEEKDAYS_SHORT.map((day) => (
                <span className="sc-cal-weekday" key={day}>
                  {day}
                </span>
              ))}
              {monthGrid(cursor.getFullYear(), cursor.getMonth()).map(renderMonthCell)}
            </div>
          ) : (
            <div className="sc-week">
              {week.map((date) => {
                const iso = toISO(date);
                const classes = classesOn(date);
                const list = eventsByDate[iso] || [];
                return (
                  <div
                    key={iso}
                    className={`sc-week-col ${iso === todayIso ? "today" : ""} ${iso === selectedIso ? "selected" : ""}`}
                  >
                    <button
                      type="button"
                      className="sc-week-head"
                      onClick={() => selectDay(date)}
                      aria-pressed={iso === selectedIso}
                    >
                      <strong>{WEEKDAYS_SHORT[(date.getDay() + 6) % 7]}</strong>
                      <small>{formatDate(iso, { day: "numeric", month: "short" })}</small>
                    </button>
                    {classes.map((c) => (
                      <div className="sc-week-item sc-tone-primary" key={c.key}>
                        {c.subject?.name}
                        <small>{formatTime(c.start)}</small>
                      </div>
                    ))}
                    {list.map((item) => (
                      <div className={`sc-week-item sc-tone-${EVENT_TYPES[item.type]?.tone || "primary"}`} key={item.id}>
                        {item.title}
                        {item.time && <small>{formatTime(item.time)}</small>}
                      </div>
                    ))}
                    {classes.length === 0 && list.length === 0 && <span className="sc-muted">Free</span>}
                  </div>
                );
              })}
            </div>
          )}

          <div className="sc-legend" aria-label="Legend">
            <span>
              <i className="sc-dot sc-tone-primary" /> Classes
            </span>
            {Object.entries(EVENT_TYPES)
              .filter(([key]) => key !== "event")
              .map(([key, { label, tone }]) => (
                <span key={key}>
                  <i className={`sc-dot sc-tone-${tone}`} /> {label}
                </span>
              ))}
          </div>
        </section>

        <aside className="card page-card sc-detail" aria-label="Selected day">
          <h2>{formatLongDate(selectedDate)}</h2>

          <p className="sc-subhead">Class schedule ({dayClasses.length})</p>
          {dayClasses.length === 0 && <p className="sc-muted">No classes this day.</p>}
          {dayClasses.map((c) => (
            <div className="timetable-row" key={c.key}>
              <span>
                {formatTime(c.start)} · {c.subject?.name}
              </span>
            </div>
          ))}

          <p className="sc-subhead">Events ({dayEvents.length})</p>
          {dayEvents.length === 0 && <p className="sc-muted">No events.</p>}
          {dayEvents.map((item) => (
            <div className="timetable-row" key={item.id}>
              <span>
                <span className={`sc-badge sc-tone-${EVENT_TYPES[item.type]?.tone || ""}`}>
                  {EVENT_TYPES[item.type]?.label}
                </span>
                {item.title}
                {item.subjectId ? ` · ${subjects.find((s) => s.id === item.subjectId)?.name || ""}` : ""}
                {item.time && ` · ${formatTime(item.time)}`}
              </span>
              <button
                type="button"
                className="icon-button"
                style={{ opacity: 1 }}
                onClick={() => onDeleteEvent(item.id)}
                aria-label={`Delete event ${item.title}`}
              >
                <Trash2 size={14} />
              </button>
            </div>
          ))}

          {dayReminders.length > 0 && (
            <>
              <p className="sc-subhead">Reminders</p>
              {dayReminders.map((r) => (
                <div className="timetable-row" key={r.id}>
                  <span>{r.title}</span>
                  <small>{formatTime(reminderTime(r))}</small>
                </div>
              ))}
            </>
          )}

          <p className="sc-subhead">Add an event on this day</p>
          <form className="sc-form" onSubmit={addEvent} style={{ marginBottom: 0 }}>
            <label className="sc-field sc-field-full">
              <span>Title</span>
              <input
                value={form.title}
                onChange={(e) => setForm((o) => ({ ...o, title: e.target.value }))}
                placeholder="e.g. Lab inspection"
                maxLength={60}
              />
            </label>
            <label className="sc-field">
              <span>Type</span>
              <select value={form.type} onChange={(e) => setForm((o) => ({ ...o, type: e.target.value }))}>
                {Object.entries(EVENT_TYPES).map(([value, { label }]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label className="sc-field">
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
            <label className="sc-field">
              <span>Time (optional)</span>
              <input type="time" value={form.time} onChange={(e) => setForm((o) => ({ ...o, time: e.target.value }))} />
            </label>
            <div className="sc-form-actions">
              <button className="add-btn" type="submit">
                <Plus size={16} /> Add event
              </button>
            </div>
          </form>
        </aside>
      </div>

      {/* Kept from the old Student Calendar so nothing is lost. */}
      <section className="card page-card">
        <h2>
          <CalendarCheck size={19} /> Upcoming Tasks
        </h2>
        {tasks.filter((task) => !task.done).length ? (
          tasks
            .filter((task) => !task.done)
            .map((task) => (
              <div className="timetable-row" key={task.id}>
                <span>
                  <Clock size={16} /> {task.name}
                </span>
                <small>{task.due}</small>
              </div>
            ))
        ) : (
          <p className="empty-message">You're all caught up!</p>
        )}
      </section>
    </>
  );
}
