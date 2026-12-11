import { useState } from "react";
import { BookOpen, Clock, Pencil, Plus, Trash2, X } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import Badge from "../../components/Badge";
import ProgressBar from "../../components/ProgressBar";
import ConfirmDialog from "../../components/ConfirmDialog";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";
import { WEEKDAYS_LONG, formatTime } from "../../utils/dates";
import { subjectProgress } from "../../utils/schedule";

const EMPTY_FORM = { name: "", code: "", type: "Theory", groups: "", hours: "3", description: "" };
const TYPES = ["Theory", "Practical", "Tutorial"];
const CLASS_TYPES = ["Lecture", "Tutorial", "Lab", "Doubt session"];
const EMPTY_CLASS = {
  weekday: "0",
  start: "09:00",
  end: "10:00",
  classGroup: "",
  room: "",
  type: "Lecture",
  topic: "",
  materials: "",
};

export default function SubjectsPage() {
  const { subjects, timetable, tasks, actions } = useTeacherData();
  const { notify } = useToast();

  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [newUnit, setNewUnit] = useState("");
  const [classForm, setClassForm] = useState(EMPTY_CLASS);
  const setClassField = (key) => (event) =>
    setClassForm((old) => ({ ...old, [key]: event.target.value }));

  const selected = subjects.find((s) => s.id === selectedId) || subjects[0] || null;
  const setField = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));

  function resetForm() {
    setForm(EMPTY_FORM);
    setEditingId(null);
  }

  function startEdit(subject) {
    setForm({
      name: subject.name,
      code: subject.code || "",
      type: subject.type,
      groups: subject.classGroups.join(", "),
      hours: String(subject.hoursPerWeek),
      description: subject.description || "",
    });
    setEditingId(subject.id);
    setSelectedId(subject.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event) {
    event.preventDefault();
    const name = form.name.trim();
    const hours = Number(form.hours);

    if (!name) return notify("Please enter a subject name.", "warn");
    if (!Number.isFinite(hours) || hours < 0 || hours > 40) {
      return notify("Enter weekly hours between 0 and 40.", "warn");
    }
    if (subjects.some((s) => s.id !== editingId && s.name.toLowerCase() === name.toLowerCase())) {
      return notify("This subject already exists!", "warn");
    }

    const fields = {
      name,
      code: form.code.trim(),
      type: form.type,
      classGroups: form.groups.split(",").map((g) => g.trim()).filter(Boolean),
      hoursPerWeek: hours,
      description: form.description.trim(),
    };

    if (editingId) {
      await actions.updateSubject(editingId, fields);
      notify("Subject updated");
    } else {
      const created = await actions.addSubject(fields);
      setSelectedId(created.id);
      notify("Subject added successfully!");
    }
    resetForm();
  }

  async function confirmDelete() {
    const subject = pendingDelete;
    setPendingDelete(null);
    if (!subject) return;
    if (editingId === subject.id) resetForm();
    await actions.deleteSubject(subject.id);
    notify("Subject deleted");
  }

  async function addUnit(event) {
    event.preventDefault();
    const title = newUnit.trim();
    if (!title || !selected) return;
    if (selected.units.some((u) => u.title.toLowerCase() === title.toLowerCase())) {
      return notify("This unit already exists!", "warn");
    }
    await actions.addUnit(selected.id, title);
    setNewUnit("");
    notify("Unit added");
  }

  async function submitClass(event) {
    event.preventDefault();
    if (!selected) return;
    if (!classForm.start || !classForm.end || classForm.end <= classForm.start) {
      return notify("Please choose an end time after the start time.", "warn");
    }
    const classGroup = classForm.classGroup.trim() || selected.classGroups?.[0] || "";

    await actions.addClass({
      subjectId: selected.id,
      weekday: Number(classForm.weekday),
      start: classForm.start,
      end: classForm.end,
      classGroup,
      room: classForm.room.trim(),
      type: classForm.type,
      topic: classForm.topic.trim(),
      materials: classForm.materials
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    });
    setClassForm((old) => ({ ...EMPTY_CLASS, weekday: old.weekday, type: old.type }));
    notify("Weekly class added");
  }

  async function removeClass(entry) {
    await actions.deleteClass(entry.id);
    notify("Weekly class deleted");
  }

  const progress = selected ? subjectProgress(selected) : null;
  const weeklyClasses = selected
    ? timetable
        .filter((e) => e.subjectId === selected.id)
        .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start))
    : [];
  const linkedTasks = selected ? tasks.filter((t) => t.subjectId === selected.id && !t.done) : [];

  return (
    <>
      <PageHeader
        eyebrow="YOUR TEACHING SPACE"
        title="Subjects"
        subtitle="Everything you teach, with syllabus progress and weekly classes."
        icon={BookOpen}
      />

      <section className="card page-card">
        <h2>{editingId ? "Edit subject" : "Add a subject"}</h2>
        <form className="ta-form" onSubmit={submit}>
          <label className="ta-field ta-field-wide">
            <span>Subject name</span>
            <input value={form.name} onChange={setField("name")} placeholder="e.g. Computer Networks" maxLength={60} />
          </label>
          <label className="ta-field">
            <span>Code</span>
            <input value={form.code} onChange={setField("code")} placeholder="CS401" maxLength={12} />
          </label>
          <label className="ta-field">
            <span>Type</span>
            <select value={form.type} onChange={setField("type")}>
              {TYPES.map((type) => (
                <option key={type}>{type}</option>
              ))}
            </select>
          </label>
          <label className="ta-field ta-field-wide">
            <span>Class groups (comma separated)</span>
            <input value={form.groups} onChange={setField("groups")} placeholder="CSE-A, CSE-B" />
          </label>
          <label className="ta-field">
            <span>Hours / week</span>
            <input type="number" min="0" max="40" value={form.hours} onChange={setField("hours")} />
          </label>
          <label className="ta-field ta-field-full">
            <span>Description (optional)</span>
            <textarea rows={2} value={form.description} onChange={setField("description")} maxLength={200} />
          </label>
          <div className="ta-form-actions">
            <button className="add-btn" type="submit">
              <Plus size={16} /> {editingId ? "Update subject" : "Add subject"}
            </button>
            {editingId && (
              <button type="button" className="edit-btn" onClick={resetForm}>
                Cancel
              </button>
            )}
          </div>
        </form>
      </section>

      <div className="ta-grid-split">
        <section className="card page-card">
          <h2>My subjects ({subjects.length})</h2>
          {subjects.length === 0 && <p className="empty-message">No subjects yet. Add one above.</p>}
          <div className="ta-subject-grid">
            {subjects.map((subject) => {
              const p = subjectProgress(subject);
              return (
                <article
                  key={subject.id}
                  className={`ta-subject-card ${selected?.id === subject.id ? "selected" : ""}`}
                >
                  <button
                    type="button"
                    className="ta-subject-select"
                    onClick={() => setSelectedId(subject.id)}
                    aria-pressed={selected?.id === subject.id}
                  >
                    <strong>{subject.name}</strong>
                    <small>
                      {subject.code || "No code"} · {subject.classGroups.join(", ") || "No groups"}
                    </small>
                    <span>
                      <Badge tone={subject.type === "Practical" ? "pink" : "primary"}>{subject.type}</Badge>
                    </span>
                    <ProgressBar value={p.percent} label={`${subject.name} syllabus progress`} />
                    <small>
                      {p.done}/{p.total} units · {subject.hoursPerWeek} hrs/week
                    </small>
                  </button>
                  <span className="row-actions">
                    <button
                      type="button"
                      className="edit-btn"
                      onClick={() => startEdit(subject)}
                      aria-label={`Edit ${subject.name}`}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="delete-btn"
                      onClick={() => setPendingDelete(subject)}
                      aria-label={`Delete ${subject.name}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </span>
                </article>
              );
            })}
          </div>
        </section>

        <aside className="card page-card ta-detail" aria-label="Subject details">
          {selected ? (
            <>
              <h2>{selected.name}</h2>
              <dl className="ta-detail-list">
                <dt>Code</dt>
                <dd>{selected.code || "—"}</dd>
                <dt>Type</dt>
                <dd>{selected.type}</dd>
                <dt>Groups</dt>
                <dd>{selected.classGroups.join(", ") || "—"}</dd>
                <dt>Hours / week</dt>
                <dd>{selected.hoursPerWeek}</dd>
                <dt>Open tasks</dt>
                <dd>{linkedTasks.length}</dd>
              </dl>
              {selected.description && <p>{selected.description}</p>}

              <p className="ta-subhead">Syllabus progress · {progress.percent}%</p>
              <ProgressBar value={progress.percent} label="Syllabus progress" />
              <div style={{ marginTop: 8 }}>
                {selected.units.map((unit) => (
                  <div className="ta-unit-row" key={unit.id}>
                    <label>
                      <input
                        type="checkbox"
                        checked={unit.done}
                        onChange={() => actions.toggleUnit(selected.id, unit.id)}
                      />
                      <span className={unit.done ? "completed" : ""}>{unit.title}</span>
                    </label>
                    <button
                      type="button"
                      className="icon-button"
                      style={{ opacity: 1 }}
                      onClick={() => actions.deleteUnit(selected.id, unit.id)}
                      aria-label={`Remove unit ${unit.title}`}
                    >
                      <X size={14} />
                    </button>
                  </div>
                ))}
                {selected.units.length === 0 && <p className="ta-muted">No units yet.</p>}
              </div>
              <form className="ta-inline-add" onSubmit={addUnit}>
                <input value={newUnit} onChange={(e) => setNewUnit(e.target.value)} placeholder="Add a unit…" aria-label="New unit" />
                <button className="add-btn" type="submit" aria-label="Add unit">
                  <Plus size={16} />
                </button>
              </form>

              <p className="ta-subhead">Weekly classes</p>
              {weeklyClasses.length === 0 && <p className="ta-muted">No classes in the timetable yet.</p>}
              {weeklyClasses.map((entry) => (
                <div className="timetable-row" key={entry.id}>
                  <span>
                    <Clock size={14} /> {WEEKDAYS_LONG[entry.weekday]}, {formatTime(entry.start)}
                  </span>
                  <small>
                    {[entry.classGroup, entry.room].filter(Boolean).join(" · ")}
                    <button
                      type="button"
                      className="icon-button"
                      style={{ opacity: 1, marginLeft: 8 }}
                      onClick={() => removeClass(entry)}
                      aria-label={`Delete class on ${WEEKDAYS_LONG[entry.weekday]} at ${formatTime(entry.start)}`}
                    >
                      <Trash2 size={13} />
                    </button>
                  </small>
                </div>
              ))}

              <p className="ta-subhead">Add a weekly class</p>
              <form className="ta-form" onSubmit={submitClass} style={{ marginBottom: 0 }}>
                <label className="ta-field">
                  <span>Day</span>
                  <select value={classForm.weekday} onChange={setClassField("weekday")}>
                    {WEEKDAYS_LONG.map((day, index) => (
                      <option key={day} value={index}>
                        {day}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="ta-field">
                  <span>Type</span>
                  <select value={classForm.type} onChange={setClassField("type")}>
                    {CLASS_TYPES.map((type) => (
                      <option key={type}>{type}</option>
                    ))}
                  </select>
                </label>
                <label className="ta-field">
                  <span>Start</span>
                  <input type="time" value={classForm.start} onChange={setClassField("start")} />
                </label>
                <label className="ta-field">
                  <span>End</span>
                  <input type="time" value={classForm.end} onChange={setClassField("end")} />
                </label>
                <label className="ta-field">
                  <span>Class group</span>
                  <input
                    value={classForm.classGroup}
                    onChange={setClassField("classGroup")}
                    placeholder={selected.classGroups?.[0] || "CSE-A"}
                    maxLength={30}
                  />
                </label>
                <label className="ta-field">
                  <span>Room</span>
                  <input value={classForm.room} onChange={setClassField("room")} placeholder="R-204" maxLength={20} />
                </label>
                <label className="ta-field ta-field-full">
                  <span>Usual topic (optional)</span>
                  <input value={classForm.topic} onChange={setClassField("topic")} maxLength={80} />
                </label>
                <label className="ta-field ta-field-full">
                  <span>Materials (optional, comma separated)</span>
                  <input value={classForm.materials} onChange={setClassField("materials")} maxLength={200} />
                </label>
                <div className="ta-form-actions">
                  <button className="add-btn" type="submit">
                    <Plus size={16} /> Add class
                  </button>
                </div>
              </form>
            </>
          ) : (
            <p className="empty-message">Select or add a subject to see its details.</p>
          )}
        </aside>
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title="Delete this subject?"
          message={`“${pendingDelete.name}” will be removed together with its weekly classes. Tasks linked to it will stay but lose the link.`}
          onConfirm={confirmDelete}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </>
  );
}
