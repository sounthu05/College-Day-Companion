import { useState } from "react";
import { ChevronDown, Trash2, UserPlus, Users } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import Badge from "../../components/Badge";
import Avatar from "../../components/Avatar";
import SegmentedTabs from "../../components/SegmentedTabs";
import ConfirmDialog from "../../components/ConfirmDialog";
import { useToast } from "../../components/ToastContext";
import { useAdminData } from "../../data/adminContext";
import { validateTeacherEmail } from "../../../access/accessUtils";
import { STATUS_META, formatDay, formatStamp, statusOf } from "./adminStatus";

export default function AdminTeachersPage() {
  const { teachers, summary, actions } = useAdminData();
  const { notify } = useToast();

  const [email, setEmail] = useState("");
  const [label, setLabel] = useState("");
  const [adding, setAdding] = useState(false);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [openId, setOpenId] = useState(null);
  const [pendingRemove, setPendingRemove] = useState(null);
  const [removing, setRemoving] = useState(false);

  async function addTeacher(event) {
    event.preventDefault();
    if (adding) return;

    const check = validateTeacherEmail(email);
    if (!check.ok) return notify(check.message, "warn");
    if (teachers.some((t) => t.email === check.email)) {
      return notify("This email is already on the list!", "warn");
    }

    setAdding(true);
    try {
      await actions.addTeacher({ email: check.email, label });
      setEmail("");
      setLabel("");
      notify("Teacher added. They can use Teacher Mode now.");
    } catch (error) {
      console.error("Add teacher failed:", error);
      notify(
        error?.code === "permission-denied"
          ? "Could not add this teacher: access was denied."
          : "Could not add this teacher. Please try again.",
        "warn"
      );
    } finally {
      setAdding(false);
    }
  }

  async function confirmRemove() {
    const teacher = pendingRemove;
    if (!teacher || removing) return;
    setRemoving(true);
    try {
      await actions.removeTeacher(teacher.email);
      if (openId === teacher.id) setOpenId(null);
      notify("Teacher removed. Their Teacher access is switched off.");
    } catch (error) {
      console.error("Remove teacher failed:", error);
      notify("Could not remove this teacher. Please try again.", "warn");
    } finally {
      setRemoving(false);
      setPendingRemove(null);
    }
  }

  const query = search.trim().toLowerCase();
  const visible = teachers.filter(
    (t) =>
      (filter === "all" || statusOf(t) === filter) &&
      (!query || t.email.includes(query) || t.name.toLowerCase().includes(query))
  );

  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Manage Teachers"
        subtitle="Add or remove teachers by Gmail address. Access changes take effect immediately."
        icon={Users}
      />

      <section className="card page-card">
        <h2>Add a teacher</h2>
        <form className="ta-form" onSubmit={addTeacher} noValidate>
          <label className="ta-field ta-field-wide">
            <span>Teacher Gmail</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@gmail.com"
              autoComplete="off"
              maxLength={120}
            />
          </label>
          <label className="ta-field">
            <span>Label (optional)</span>
            <input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="e.g. Maths dept."
              maxLength={60}
            />
          </label>
          <div className="ta-form-actions">
            <button className="add-btn" type="submit" disabled={adding}>
              <UserPlus size={16} /> {adding ? "Adding..." : "Add teacher"}
            </button>
          </div>
        </form>
        <p className="ta-muted">
          The teacher signs in with this exact Google account. Their name and photo appear here after
          their first sign-in.
        </p>
      </section>

      <section className="card page-card">
        <div className="ta-toolbar">
          <h2>Authorized teachers ({summary.total})</h2>
          <SegmentedTabs
            label="Filter by status"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: summary.total },
              { value: "active", label: "Active", count: summary.active },
              { value: "inactive", label: "Inactive", count: summary.inactive },
            ]}
          />
        </div>

        {teachers.length > 0 && (
          <div className="ta-form" style={{ margin: "0 0 8px" }}>
            <label className="ta-field ta-field-full">
              <span>Search by name or email</span>
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" />
            </label>
          </div>
        )}

        {visible.map((teacher) => {
          const meta = STATUS_META[statusOf(teacher)];
          const open = openId === teacher.id;
          const detailsId = `teacher-details-${teacher.id}`;
          return (
            <div className="ta-teacher-block" key={teacher.id}>
              <div className="ta-teacher-row">
                <span className="ta-avatar" aria-hidden="true">
                  <Avatar key={teacher.photoURL} src={teacher.photoURL} name={teacher.name || teacher.email} />
                </span>
                <div className="ta-teacher-info">
                  <strong>{teacher.name || teacher.email}</strong>
                  <small>{teacher.name ? teacher.email : "Name appears after first sign-in"}</small>
                  <small>
                    {teacher.lastSignIn ? `Last sign-in ${formatStamp(teacher.lastSignIn)}` : "Never signed in"}
                  </small>
                </div>
                <Badge tone={meta.tone}>{meta.label}</Badge>
                <span className="row-actions">
                  <button
                    type="button"
                    className="edit-btn"
                    aria-expanded={open}
                    aria-controls={detailsId}
                    onClick={() => setOpenId(open ? null : teacher.id)}
                  >
                    Details <ChevronDown size={14} style={{ marginLeft: 4, verticalAlign: "-2px" }} />
                  </button>
                  <button
                    type="button"
                    className="delete-btn"
                    onClick={() => setPendingRemove(teacher)}
                    aria-label={`Remove ${teacher.email}`}
                  >
                    <Trash2 size={15} />
                  </button>
                </span>
              </div>

              {open && (
                <div className="ta-teacher-details" id={detailsId}>
                  <dl className="ta-detail-list">
                    <dt>Gmail</dt>
                    <dd>{teacher.email}</dd>
                    <dt>Google name</dt>
                    <dd>{teacher.name || "Not signed in yet"}</dd>
                    <dt>Label</dt>
                    <dd>{teacher.label || "—"}</dd>
                    <dt>Status</dt>
                    <dd>{meta.label}</dd>
                    <dt>Added</dt>
                    <dd>
                      {teacher.addedAt ? formatDay(teacher.addedAt) : "—"}
                      {teacher.addedBy ? ` by ${teacher.addedBy}` : ""}
                    </dd>
                    <dt>Last sign-in</dt>
                    <dd>{teacher.lastSignIn ? formatStamp(teacher.lastSignIn) : "Never"}</dd>
                  </dl>
                </div>
              )}
            </div>
          );
        })}

        {visible.length === 0 && (
          <div className="ta-empty-state">
            {teachers.length === 0 ? (
              <>
                <strong>No teachers yet</strong>
                Add a Gmail address above to give someone Teacher access.
              </>
            ) : (
              "No teachers match this view."
            )}
          </div>
        )}
      </section>

      {pendingRemove && (
        <ConfirmDialog
          title="Remove this teacher?"
          message={`${pendingRemove.email} will lose access to Teacher Mode straight away. Their saved Teacher data is kept but stays locked; if you add them again later, it comes back.`}
          confirmLabel={removing ? "Removing..." : "Remove"}
          onConfirm={confirmRemove}
          onCancel={() => !removing && setPendingRemove(null)}
        />
      )}
    </>
  );
}
