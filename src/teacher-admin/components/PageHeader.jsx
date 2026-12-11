// Same markup as the headers in your student pages (.page-header).
export default function PageHeader({ eyebrow, title, subtitle, icon: Icon }) {
  return (
    <header className="page-header">
      <div>
        <span className="date-label">{eyebrow}</span>
        <h1>{title}</h1>
        {subtitle && <p>{subtitle}</p>}
      </div>
      {Icon && <Icon size={30} />}
    </header>
  );
}
