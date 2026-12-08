"use client";

import { useEffect, useState } from "react";

/** Sticky in-page section links with scroll spy. */
export function SubNav({
  sections,
  ariaLabel,
}: {
  sections: readonly (readonly [string, string])[];
  ariaLabel: string;
}) {
  const [active, setActive] = useState(sections[0][0]);

  useEffect(() => {
    const els = sections
      .map(([id]) => document.getElementById(id))
      .filter((e): e is HTMLElement => Boolean(e));
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setActive(e.target.id);
      },
      { rootMargin: "-120px 0px -65% 0px" },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [sections]);

  return (
    <div className="sl-subnav">
      <nav className="shell" aria-label={ariaLabel}>
        {sections.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-current={active === id}
            onClick={() =>
              document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
