import {
  Backpack,
  Bell,
  BookOpen,
  CalendarDays,
  ClipboardList,
  Clock,
  Sun,
  Sunrise,
  Wallet,
} from "lucide-react";
import StatCard from "../../components/StatCard";
import Badge from "../../components/Badge";
import { useTeacherData } from "../../data/teacherContext";
import useNow from "../../hooks/useNow";
import {
  addDays,
  formatDate,
  formatLongDate,
  formatTime,
  getGreeting,
  relativeDay,
  timeOf,
  toISO,
  weekDates,
} from "../../utils/dates";
import { classesForDate, lessonTitle, subjectName } from "../../utils/schedule";
import { formatMoney, monthKeyOf, monthSpent } from "../../utils/budget";

const TONES = ["primary", "pink", "green", "amber"];

export default function HomePage({ onNavigate }) {
  const {
    profile,
    subjects,
    tasks,
    timetable,
    carry,
    prepItems,
    prepared,
    taught,
    reminders,
    expenses,
    events,
    budgetLimit,
  } = useTeacherData();
  const now = useNow();

  const todayIso = toISO(now);
  const nowStamp = `${todayIso}T${timeOf(now)}`;
  const todayClasses = classesForDate(timetable, subjects, now);
  const tomorrowClasses = classesForDate(timetable, subjects, addDays(now, 1));

  const taughtCount = todayClasses.filter((c) => taught[c.key]).length;
  const nextClass = todayClasses.find((c) => !taught[c.key] && c.end > timeOf(now));

  const pendingTasks = tasks.filter((t) => !t.done);
  const upcomingReminders = reminders
    .filter((r) => !r.done && `${r.date}T${r.time}` >= nowStamp)
    .sort((a, b) => `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`));

  const lessonsToPrepare = tomorrowClasses.filter((c) => !prepared[c.key]).length;
  const checklistLeft = prepItems.filter((i) => !i.done).length;

  const packed = carry.filter((i) => i.done).length;
  const remainingBudget = budgetLimit - monthSpent(expenses, monthKeyOf(todayIso));
  const weekIsos = weekDates(now).map(toISO);
  const eventsThisWeek = events.filter((e) => weekIsos.includes(e.date)).length;

  const firstName = (profile?.name || "Teacher").replace(/^(Dr|Prof|Mr|Ms|Mrs)\.?\s+/i, "");

  const quick = [
    { id: "subjects", icon: BookOpen, title: "Subjects", note: `${subjects.length} subjects` },
    { id: "tasks", icon: ClipboardList, title: "Tasks", note: `${pendingTasks.length} pending` },
    { id: "plan", tab: "today", icon: Sun, title: "Today's Plan", note: `${todayClasses.length} classes` },
    { id: "plan", tab: "tomorrow", icon: Sunrise, title: "Tomorrow's Prep", note: `${lessonsToPrepare + checklistLeft} to do` },
    { id: "carry", icon: Backpack, title: "Things to Carry", note: `${packed}/${carry.length} packed` },
    { id: "budget", icon: Wallet, title: "Budget", note: `${formatMoney(remainingBudget)} left` },
    { id: "calendar", icon: CalendarDays, title: "Calendar", note: `${eventsThisWeek} events this week` },
    { id: "reminders", icon: Bell, title: "Reminders", note: `${upcomingReminders.length} upcoming` },
  ];

  return (
    <>
      <header className="welcome-section">
        <div>
          <span className="date-label">{formatLongDate(now).toUpperCase()}</span>
          <h1>
            {getGreeting(now)}, {firstName}!
          </h1>
        </div>
        <div className="home-header-actions">
          <Bell size={19} />
        </div>
      </header>

      <section className="motivation-banner">
        <div>
          {todayClasses.length === 0 ? (
            <>
              <p>No classes scheduled today</p>
              <strong>Great time to plan ahead.</strong>
            </>
          ) : nextClass ? (
            <>
              <p>
                Next up: {subjectName(subjects, nextClass.subjectId)}
                {nextClass.classGroup ? ` (${nextClass.classGroup})` : ""}
              </p>
              <strong>
                {formatTime(nextClass.start)}
                {nextClass.room ? ` · ${nextClass.room}` : ""}
              </strong>
            </>
          ) : (
            <>
              <p>That's all your classes for today</p>
              <strong>Time to prepare for tomorrow.</strong>
            </>
          )}
        </div>
      </section>

      <section className="ta-stat-grid" aria-label="Summary statistics">
        <StatCard icon={Sun} tone="primary" value={`${taughtCount}/${todayClasses.length}`} label="Classes taught today" />
        <StatCard icon={ClipboardList} tone="green" value={pendingTasks.length} label="Pending tasks" />
        <StatCard icon={Bell} tone="rose" value={upcomingReminders.length} label="Upcoming reminders" />
        <StatCard icon={Sunrise} tone="amber" value={lessonsToPrepare + checklistLeft} label="Prep items left" />
      </section>

      <h2 className="section-title">Today</h2>

      <div className="ta-grid-2">
        <section className="card page-card">
          <div className="ta-card-title-row">
            <h2>
              <Sun size={18} /> Today's teaching schedule
            </h2>
            <button type="button" className="text-link" onClick={() => onNavigate("plan", { tab: "today" })}>
              Full plan →
            </button>
          </div>
          {todayClasses.length === 0 && <p className="empty-message">No classes today. Add weekly classes under Subjects.</p>}
          {todayClasses.slice(0, 4).map((c) => (
            <div className={`ta-schedule-item ${taught[c.key] ? "is-done" : ""}`} key={c.key}>
              <div className="ta-time">
                {formatTime(c.start)}
                <small>{c.room}</small>
              </div>
              <div className="ta-schedule-main">
                <strong>{subjectName(subjects, c.subjectId)}</strong>
                <small>
                  {c.classGroup} · {c.type}
                </small>
              </div>
              {taught[c.key] && <Badge tone="green">Taught</Badge>}
            </div>
          ))}
          {todayClasses.length > 4 && (
            <p className="ta-muted">+{todayClasses.length - 4} more classes today</p>
          )}
        </section>

        <section className="card page-card">
          <div className="ta-card-title-row">
            <h2>
              <ClipboardList size={18} /> Pending tasks
            </h2>
            <button type="button" className="text-link" onClick={() => onNavigate("tasks")}>
              All tasks →
            </button>
          </div>
          {pendingTasks.length === 0 && <p className="empty-message">Nothing pending.</p>}
          {pendingTasks
            .slice()
            .sort((a, b) => a.due.localeCompare(b.due))
            .slice(0, 4)
            .map((task) => (
              <div className="timetable-row" key={task.id}>
                <span>
                  <Clock size={15} /> {task.title}
                </span>
                <small>{relativeDay(task.due, todayIso)}</small>
              </div>
            ))}
          <p className="ta-muted">
            {tasks.length - pendingTasks.length} of {tasks.length} tasks completed
          </p>
        </section>

        <section className="card page-card">
          <div className="ta-card-title-row">
            <h2>
              <Bell size={18} /> Upcoming reminders
            </h2>
            <button type="button" className="text-link" onClick={() => onNavigate("reminders")}>
              View all →
            </button>
          </div>
          {upcomingReminders.length === 0 && <p className="empty-message">No upcoming reminders.</p>}
          {upcomingReminders.slice(0, 3).map((r) => (
            <div className="timetable-row" key={r.id}>
              <span>
                <Clock size={15} /> {r.title}
              </span>
              <small>
                {relativeDay(r.date, todayIso)}, {formatTime(r.time)}
              </small>
            </div>
          ))}
        </section>

        <section className="card page-card">
          <div className="ta-card-title-row">
            <h2>
              <Sunrise size={18} /> Tomorrow's preparation
            </h2>
            <button type="button" className="text-link" onClick={() => onNavigate("plan", { tab: "tomorrow" })}>
              Prepare →
            </button>
          </div>
          {tomorrowClasses.length === 0 && (
            <p className="empty-message">No classes tomorrow.</p>
          )}
          {tomorrowClasses.slice(0, 3).map((c) => (
            <div className="timetable-row" key={c.key}>
              <span>{prepared[c.key] ? "✓" : "○"} {lessonTitle(c)}</span>
              <small>{formatTime(c.start)}</small>
            </div>
          ))}
          <p className="ta-muted">
            {lessonsToPrepare} lessons and {checklistLeft} checklist items still to do ·{" "}
            {formatDate(toISO(addDays(now, 1)), { weekday: "long" })}
          </p>
        </section>
      </div>

      <h2 className="section-title">Quick access</h2>
      <section className="ta-quick-grid">
        {quick.map(({ id, tab, icon: Icon, title, note }, index) => (
          <button
            key={`${id}-${title}`}
            type="button"
            className={`ta-quick ta-tone-${TONES[index % TONES.length]}`}
            onClick={() => onNavigate(id, tab ? { tab } : undefined)}
          >
            <span className="ta-stat-icon">
              <Icon size={18} />
            </span>
            <span>
              <strong>{title}</strong>
              <small>{note}</small>
            </span>
          </button>
        ))}
      </section>
    </>
  );
}
