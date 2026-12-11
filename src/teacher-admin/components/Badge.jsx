// Small coloured label. tone: primary | green | amber | rose | pink | danger | (none = neutral)
export default function Badge({ tone, children }) {
  return <span className={`ta-badge ${tone ? `ta-tone-${tone}` : ""}`}>{children}</span>;
}
