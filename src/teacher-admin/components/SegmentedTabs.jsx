// Small pill-style switcher (filters, Month/Week toggle).
// options: [{ value, label, count? }]
export default function SegmentedTabs({ options, value, onChange, label }) {
  return (
    <div className="ta-tabs" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className="ta-tab"
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {option.count !== undefined && <span className="ta-tab-count">{option.count}</span>}
        </button>
      ))}
    </div>
  );
}
