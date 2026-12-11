// A number with an icon: used for "useful summary statistics".
export default function StatCard({ icon: Icon, value, label, tone = "primary" }) {
  return (
    <article className={`ta-stat ta-tone-${tone}`}>
      <span className="ta-stat-icon">
        <Icon size={20} />
      </span>
      <span>
        <strong>{value}</strong>
        <small>{label}</small>
      </span>
    </article>
  );
}
