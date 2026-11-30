/** Two rows of topics drifting in opposite directions. Decorative: hidden from assistive tech. */
export function Marquee({ top, bottom }: { top: string[]; bottom: string[] }) {
  const row = (items: string[], reverse = false) => (
    <div className={`hm-marquee-row${reverse ? " rev" : ""}`}>
      <div className="hm-marquee-track">
        {[...items, ...items].map((t, i) => (
          <span key={`${t}-${i}`}>{t}</span>
        ))}
      </div>
    </div>
  );
  return (
    <div className="hm-marquee" aria-hidden="true">
      {row(top)}
      {row(bottom, true)}
    </div>
  );
}
