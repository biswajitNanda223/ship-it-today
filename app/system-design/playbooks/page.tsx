import type { Metadata } from "next";
import Link from "next/link";
import { families, strategies } from "../../_lab/playbooks/caching/strategies";

export const metadata: Metadata = { title: "Playbooks" };

export default function PlaybooksPage() {
  return (
    <div className="lab-lesson">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <span>Playbooks</span>
        </div>
        <div className="lab-title-row">
          <h1>
            Code-first, <em>visual guides.</em>
          </h1>
        </div>
        <p className="lab-lede">
          A playbook takes one topic and shows every technique in it: an animated flow, the state of the system at each step, a tested TypeScript implementation, and an honest list of trade-offs.
        </p>
      </header>

      <Link href="/system-design/playbooks/caching" className="pb-card">
        <span className="lab-kicker">Playbook · 12 strategies</span>
        <h2>Caching strategies</h2>
        <p>Cache-aside, read-through, refresh-ahead, write-through, write-back, write-around, LRU, LFU, TTL, event invalidation, request coalescing and multi-level caches.</p>
        <ul>
          {families.map((f) => (
            <li key={f}>
              <b>{f}</b>
              {strategies
                .filter((s) => s.family === f)
                .map((s) => s.name)
                .join(" · ")}
            </li>
          ))}
        </ul>
        <span className="pb-card-cta">Open the playbook →</span>
      </Link>
    </div>
  );
}
