import Link from "next/link";
import type { Doc } from "./types";

export function DocsIndex({ docs, base, title, accent, intro }: { docs: Doc[]; base: string; title: string; accent: string; intro: string }) {
  return (
    <div className="lab-lesson">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <span>Docs</span>
        </div>
        <div className="lab-title-row">
          <h1>
            {title} <em>{accent}</em>
          </h1>
          <div className="lab-chips">
            <span className="lab-chip purple">{docs.length} guides</span>
            <span className="lab-chip">{docs.reduce((n, d) => n + d.minutes, 0)} min total</span>
          </div>
        </div>
        <p className="lab-lede">{intro}</p>
      </header>
      <div className="lab-grid">
        {docs.map((d, i) => (
          <Link key={d.slug} href={`${base}/${d.slug}`} className="lab-tile">
            <span className="lab-tile-no">{String(i + 1).padStart(2, "0")}</span>
            <b>{d.title}</b>
            <p>{d.summary}</p>
            <span className="lab-tile-meta">
              {d.tags.join(" · ")} · {d.minutes} min · {d.level}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
