import { useState } from "react";
import { ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import Badge from "../../components/Badge";
import SegmentedTabs from "../../components/SegmentedTabs";
import { useToast } from "../../components/ToastContext";
import { useTeacherData } from "../../data/teacherContext";
import useNow from "../../hooks/useNow";
import { formatDate, relativeDay, toISO } from "../../utils/dates";
import { subjectName } from "../../utils/schedule";

const PRIORITIES = ["High", "Medium", "Low"];
const PRIORITY_TONE = { High: "danger", Medium: "amber", Low: "green" };

export default function TasksPage() {
  const { tasks, subjects, actions } = useTeacherData();
  const { notify } = useToast();
  const todayIso = toISO(useNow());

  const [filter, setFilter] = useState("all");
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ title: "", due: "", priority: "Medium", subjectId: "" });

  const setField = (key) => (event) => setForm((old) => ({ ...old, [key]: event.target.value }));

  function resetForm() {
    setForm({ title: "", due: "", priority: "Medium", subjectId: "" });
    setEditingId(null);
  }

  function startEdit(task) {
    setForm({ title: task.title, due: task.due, priority: task.priority, subjectId: task.subjectId || "" });
    setEditingId(task.id);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(event) {
    event.preventDefault();
    const title = form.title.trim();
    if (!title) return notify("Please enter a task name.", "warn");
    if (!form.due) return notify("Please choose a due date.", "warn");
    if (tasks.some((t) => t.id !== editingId && t.title.toLowerCase() === title.toLowerCase())) {
      return notify("This task already exists!", "warn");
    }

    const fields = { title, due: form.due, priority: form.priority, subjectId: form.subjectId };
    if (editingId) {
      await actions.updateTask(editingId, fields);
      notify("Task updated");
    } else {
      await actions.addTask(fields);
      notify("Task added");
    }
    resetForm();
  }

  async function remove(task) {
    if (editingId === task.id) resetForm();
    await actions.deleteTask(task.id);
    notify("Task deleted");
  }

  async function toggle(task) {
    await actions.toggleTask(task.id);
    notify(task.done ? "Task marked pending" : "Task completed");
  }

  const pending = tasks.filter((t) => !t.done).length;
  const completed = tasks.length - pending;

  const visible = tasks
    .filter((t) => (filter === "pending" ? !t.done : filter === "completed" ? t.done : true))
    .sort((a, b) => Number(a.done) - Number(b.done) || a.due.localeCompare(b.due));

  return (
    <>
      <PageHeader
        eyebrow="STAY ON TRACK"
        title="Tasks"
        subtitle="Marking, paperwork and prep. One task at a time."
        icon={ClipboardList}
      />

      <section className="card page-card">
        <h2>{editingId ? "Edit task" : "Add a task"}</h2>
        <form className="ta-form" onSubmit={submit}>
          <label className="ta-field ta-field-wide">
            <span>Task</span>
            <input value={form.title} onChange={setField("title")} placeholder="What do you need to do?" maxLength={100} />
          </label>
          <label className="ta-field">
            <span>Due date</span>
            <input type="date" value={form.due} onChange={setField("due")} />
          </label>
          <label className="ta-field">
            <span>Priority</span>
            <select value={form.priority} onChange={setField("priority")}>
              {PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label className="ta-field">
            <span>Subject</span>
            <select value={form.subjectId} onChange={setField("subjectId")}>
              <option value="">General</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <div className="ta-form-actions">
            <button className="add-btn" type="submit">
              <Plus size={16} /> {editingId ? "Update task" : "Add task"}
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
        <div className="ta-toolbar">
          <div className="section-heading-row">
            <h2 style={{ margin: 0 }}>Your tasks</h2>
            <span className="task-count">
              {completed}/{tasks.length} completed
            </span>
          </div>
          <SegmentedTabs
            label="Filter tasks"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: tasks.length },
              { value: "pending", label: "Pending", count: pending },
              { value: "completed", label: "Completed", count: completed },
            ]}
          />
        </div>

        <div className="task-list">
          {visible.map((task) => {
            const overdue = !task.done && task.due < todayIso;
            return (
              <div className="task-item task-page-row" key={task.id}>
                <label>
                  <input type="checkbox" checked={task.done} onChange={() => toggle(task)} />
                  <span className={task.done ? "completed" : ""}>
                    {task.title}
                    <small>
                      {overdue ? "Overdue · " : "Due "}
                      {relativeDay(task.due, todayIso)} ({formatDate(task.due, { day: "numeric", month: "short" })}) ·{" "}
                      {subjectName(subjects, task.subjectId)}
                    </small>
                  </span>
                </label>
                <span className="row-actions">
                  {overdue && <Badge tone="rose">Overdue</Badge>}
                  <Badge tone={PRIORITY_TONE[task.priority]}>{task.priority}</Badge>
                  <button
                    type="button"
                    className="edit-btn"
                    onClick={() => startEdit(task)}
                    aria-label={`Edit ${task.title}`}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={() => remove(task)}
                    aria-label={`Delete ${task.title}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              </div>
            );
          })}
          {visible.length === 0 && (
            <p className="empty-message">
              {tasks.length === 0 ? "No tasks yet. Add your first task above." : "No tasks in this view."}
            </p>
          )}
        </div>
      </section>
    </>
  );
}
