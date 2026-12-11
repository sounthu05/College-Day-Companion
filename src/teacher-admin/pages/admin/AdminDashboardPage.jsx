import { LayoutDashboard, LogIn, Pause, ShieldCheck, UserPlus, UserX, Users } from "lucide-react";
import PageHeader from "../../components/PageHeader";
import StatCard from "../../components/StatCard";
import Badge from "../../components/Badge";
import Avatar from "../../components/Avatar";
import { useAdminData } from "../../data/adminContext";
import { STATUS_META, formatDay, formatStamp, statusOf } from "./adminStatus";

function TeacherLine({ teacher, detail }) {
  const meta = STATUS_META[statusOf(teacher)];
  return (
    <div className="ta-teacher-row" style={{ gridTemplateColumns: "40px minmax(0,1fr) auto" }}>
      <span className="ta-avatar" aria-hidden="true">
        <Avatar key={teacher.photoURL} src={teacher.photoURL} name={teacher.name || teacher.email} />
      </span>
      <div className="ta-teacher-info">
        <strong>{teacher.name || teacher.email}</strong>
        <small>{teacher.name ? teacher.email : "Name appears after first sign-in"}</small>
        <small>{detail}</small>
      </div>
      <Badge tone={meta.tone}>{meta.label}</Badge>
    </div>
  );
}

export default function AdminDashboardPage({ onNavigate }) {
  const { teachers, summary } = useAdminData();

  const recentlyAdded = teachers.slice(0, 4);
  const recentSignIns = teachers
    .filter((t) => t.lastSignIn)
    .sort((a, b) => b.lastSignIn.localeCompare(a.lastSignIn))
    .slice(0, 4);

  return (
    <>
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Admin Dashboard"
        subtitle="Manage which teachers can use Teacher Mode."
        icon={LayoutDashboard}
      />

      <section className="ta-stat-grid" style={{ marginTop: 0, marginBottom: 18 }} aria-label="Summary">
        <StatCard icon={Users} tone="primary" value={summary.total} label="Total teachers" />
        <StatCard icon={ShieldCheck} tone="green" value={summary.active} label="Active (last 30 days)" />
        <StatCard icon={Pause} tone="amber" value={summary.inactive} label="Inactive" />
        <StatCard icon={UserX} tone="rose" value={summary.neverSignedIn} label="Never signed in" />
      </section>

      {teachers.length === 0 ? (
        <section className="card page-card">
          <div className="ta-empty-state">
            <strong>No teachers yet</strong>
            Add a teacher's Gmail address to give them access to Teacher Mode.
          </div>
          <div className="ta-form-actions" style={{ justifyContent: "center" }}>
            <button className="add-btn" type="button" onClick={() => onNavigate("teachers")}>
              <UserPlus size={16} /> Add a teacher
            </button>
          </div>
        </section>
      ) : (
        <div className="ta-grid-2">
          <section className="card page-card">
            <div className="ta-card-title-row">
              <h2>
                <UserPlus size={18} /> Recently added
              </h2>
              <button type="button" className="text-link" onClick={() => onNavigate("teachers")}>
                Manage →
              </button>
            </div>
            {recentlyAdded.map((teacher) => (
              <TeacherLine
                key={teacher.id}
                teacher={teacher}
                detail={teacher.addedAt ? `Added ${formatDay(teacher.addedAt)}` : "Adding..."}
              />
            ))}
          </section>

          <section className="card page-card">
            <h2>
              <LogIn size={18} /> Recent sign-ins
            </h2>
            {recentSignIns.length === 0 && (
              <p className="empty-message">Nobody on the list has signed in yet.</p>
            )}
            {recentSignIns.map((teacher) => (
              <TeacherLine
                key={teacher.id}
                teacher={teacher}
                detail={`Last sign-in ${formatStamp(teacher.lastSignIn)}`}
              />
            ))}
          </section>
        </div>
      )}

      <section className="card page-card">
        <h2>How status works</h2>
        <ul className="ta-status-legend">
          {Object.values(STATUS_META).map((meta) => (
            <li key={meta.label}>
              <Badge tone={meta.tone}>{meta.label}</Badge>
              <span>{meta.help}</span>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
