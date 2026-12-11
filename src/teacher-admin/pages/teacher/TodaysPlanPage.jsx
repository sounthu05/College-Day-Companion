import { useState } from "react";
import { BookOpen, Check, ClipboardList, Clock, MapPin, Sun } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import Badge from "../../components/Badge";
import ProgressBar from "../../components/ProgressBar";
import StatCard from "../../components/StatCard";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";
import useNow from "../../hooks/useNow";
import { durationLabel, formatLongDate, formatTime, timeOf } from "../../utils/dates";
import { classesForDate, lessonTitle, subjectProgress } from "../../utils/schedule";

const TYPE_TONE = { Lecture: "primary", Tutorial: "amber", Lab: "pink", "Doubt session": "green" };

export default function TodaysPlanPage({ embedded = false }) {
  const { subjects, timetable, taught, actions } = useTeacherData();
  const { notify } = useToast();
  const now = useNow();
  const [selectedKey, setSelectedKey] = useState(null);

  const classes = classesForDate(timetable, subjects, now);
  const nowTime = timeOf(now);
  const nextClass = classes.find((c) => !taught[c.key] && c.end > nowTime);
  const selected = classes.find((c) => c.key === selectedKey) || nextClass || classes[0] || null;

  const taughtCount = classes.filter((c) => taught[c.key]).length;
  const percent = classes.length ? Math.round((taughtCount / classes.length) * 100) : 0;
  const totalMinutes = classes.reduce((sum, c) => {
    const [sh, sm] = c.start.split(":").map(Number);
    const [eh, em] = c.end.split(":").map(Number);
    return sum + (eh * 60 + em - (sh * 60 + sm));
  }, 0);

  async function toggleTaught(c) {
    await actions.toggleTaught(c.key);
    notify(taught[c.key] ? "Marked as not taught" : "Marked as taught");
  }

  const progress = selected?.subject ? subjectProgress(selected.subject) : null;

  return (
    <>
      {embedded ? (
        <p className="ta-muted" style={{ margin: "0 0 14px" }}>
          {formatLongDate(now)}
        </p>
      ) : (
        <PageHeader eyebrow="TODAY" title="Today's Plan" subtitle={formatLongDate(now)} icon={Sun} />
      )}

      <section className="ta-stat-grid" style={{ marginTop: 0, marginBottom: 18 }}>
        <StatCard icon={BookOpen} tone="primary" value={classes.length} label="Classes today" />
        <StatCard icon={Check} tone="green" value={`${taughtCount}/${classes.length}`} label="Taught so far" />
        <StatCard icon={Clock} tone="amber" value={`${(totalMinutes / 60).toFixed(totalMinutes % 60 ? 1 : 0)} h`} label="Teaching time" />
        <StatCard
          icon={ClipboardList}
          tone="pink"
          value={nextClass ? formatTime(nextClass.start) : "—"}
          label={nextClass ? "Next class starts" : "No more classes"}
        />
      </section>

      {classes.length === 0 ? (
        <section className="card page-card">
          <h2>No classes today</h2>
          <p className="empty-message">Nothing is scheduled for today. Add weekly classes under Subjects to see them here.</p>
        </section>
      ) : (
        <>
          <div className="ta-grid-split">
            <section className="card page-card">
              <div className="ta-card-title-row">
                <h2>Class schedule</h2>
                <span className="task-count">{percent}% taught</span>
              </div>
              <ProgressBar value={percent} label="Classes taught today" />
              <div style={{ marginTop: 10 }}>
                {classes.map((c) => (
                  <button
                    type="button"
                    key={c.key}
                    className={`ta-schedule-item ${taught[c.key] ? "is-done" : ""} ${
                      selected?.key === c.key ? "is-selected" : ""
                    }`}
                    onClick={() => setSelectedKey(c.key)}
                    aria-pressed={selected?.key === c.key}
                  >
                    <span className="ta-time">
                      {formatTime(c.start)}
                      <small>to {formatTime(c.end)}</small>
                    </span>
                    <span className="ta-schedule-main">
                      <strong>{c.subject?.name || "Class"}</strong>
                      <span className="ta-meta">
                        <span>{c.classGroup}</span>
                        <span>
                          <MapPin size={12} /> {c.room}
                        </span>
                      </span>
                    </span>
                    <span className="ta-row-meta">
                      {nextClass?.key === c.key && <Badge tone="amber">Next</Badge>}
                      {taught[c.key] && <Badge tone="green">Taught</Badge>}
                      <Badge tone={TYPE_TONE[c.type]}>{c.type}</Badge>
                    </span>
                  </button>
                ))}
              </div>
            </section>

            <aside className="card page-card ta-detail" aria-label="Class details">
              {selected && (
                <>
                  <h2>{selected.subject?.name || "Class details"}</h2>
                  <dl className="ta-detail-list">
                    <dt>Time</dt>
                    <dd>
                      {formatTime(selected.start)} – {formatTime(selected.end)} ({durationLabel(selected.start, selected.end)})
                    </dd>
                    <dt>Class</dt>
                    <dd>{selected.classGroup}</dd>
                    <dt>Room</dt>
                    <dd>{selected.room}</dd>
                    <dt>Type</dt>
                    <dd>{selected.type}</dd>
                    <dt>Subject code</dt>
                    <dd>{selected.subject?.code || "—"}</dd>
                  </dl>

                  <p className="ta-subhead">Lesson to teach</p>
                  <p style={{ margin: 0, color: "var(--heading)", fontWeight: 600 }}>{lessonTitle(selected)}</p>

                  <p className="ta-subhead">Materials needed</p>
                  {(selected.materials || []).length ? (
                    <ul className="ta-bullets">
                      {(selected.materials || []).map((m) => (
                        <li key={m}>{m}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="ta-muted">No materials listed.</p>
                  )}

                  {progress && (
                    <>
                      <p className="ta-subhead">
                        Syllabus progress · {progress.done}/{progress.total} units
                      </p>
                      <ProgressBar value={progress.percent} label="Syllabus progress" />
                    </>
                  )}

                  <div className="ta-form-actions" style={{ marginTop: 16 }}>
                    <button className="add-btn" type="button" onClick={() => toggleTaught(selected)}>
                      <Check size={16} /> {taught[selected.key] ? "Mark as not taught" : "Mark as taught"}
                    </button>
                  </div>
                </>
              )}
            </aside>
          </div>

          <section className="card page-card">
            <h2>Lessons to teach today</h2>
            <div className="checklist-box">
              {classes.map((c) => (
                <div className="checklist-row" key={c.key}>
                  <label>
                    <input type="checkbox" checked={Boolean(taught[c.key])} onChange={() => toggleTaught(c)} />
                    <span className={taught[c.key] ? "completed" : ""}>
                      {lessonTitle(c)} <small style={{ color: "var(--text-muted)" }}>· {c.subject?.name} ({c.classGroup})</small>
                    </span>
                  </label>
                  <span className="ta-muted">{formatTime(c.start)}</span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
