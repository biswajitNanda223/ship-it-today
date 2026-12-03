"use client";

import Link from "next/link";
import { useState } from "react";
import { CodeBlock } from "./CodeBlock";
import { EvictionLab } from "./EvictionLab";
import { StrategyFlow } from "./StrategyFlow";
import { chooser, comparison, families, strategies } from "./strategies";
import type { Family } from "./types";

const familyBlurb: Record<Family, { title: string; text: string }> = {
  Read: { title: "Read strategies", text: "Who fills the cache, and when? These three decide how data gets in." },
  Write: { title: "Write strategies", text: "What happens to the cache when data changes? These three trade speed against safety." },
  Eviction: { title: "Eviction and expiry", text: "Memory is finite and data goes stale. These decide what gets thrown away, and when." },
  "Invalidation & scale": { title: "Invalidation and scale", text: "Keeping many caches correct, protecting the database, and stacking tiers for speed." },
};

const ladder: [string, string, number][] = [
  ["In-process memory", "~100 ns", 6],
  ["Shared cache (Redis)", "~1 ms", 38],
  ["Database", "~10 ms", 62],
  ["Remote API", "~100 ms", 86],
];

export function CachingPlaybook({ code, types }: { code: Record<string, string>; types: string }) {
  const [need, setNeed] = useState<number | null>(null);
  const picked = need === null ? [] : chooser[need].ids;

  return (
    <div className="lab-lesson pb">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <Link href="/system-design/playbooks">Playbooks</Link>
          <span>/</span>
          <span>Caching</span>
        </div>
        <div className="lab-title-row">
          <h1>
            Caching strategies, <em>in motion.</em>
          </h1>
          <div className="lab-chips">
            <span className="lab-chip purple">12 strategies</span>
            <span className="lab-chip">12 TypeScript modules</span>
            <span className="lab-chip lime">all tested</span>
          </div>
        </div>
        <p className="lab-lede">
          Each strategy below has an animated request flow, a live view of what the cache and database hold at every step, a complete TypeScript implementation, and the trade-offs that decide when to use it. The code on this page is real: it is type-checked and covered by tests, and the eviction simulators run the very same classes you can read.
        </p>
      </header>

      <section className="pb-intro" aria-label="Why cache">
        <div className="lab-card">
          <span className="lab-kicker">Why cache at all</span>
          <p>Every hop down this ladder is roughly ten times slower than the one above it. A cache keeps answers high on the ladder, so most requests never reach the bottom.</p>
          <ul className="pb-ladder">
            {ladder.map(([label, time, w]) => (
              <li key={label}>
                <span>{label}</span>
                <i style={{ width: `${w}%` }} />
                <code>{time}</code>
              </li>
            ))}
          </ul>
        </div>

        <div className="lab-card">
          <span className="lab-kicker">What are you trying to do?</span>
          <div className="pb-need" role="group" aria-label="Pick a goal">
            {chooser.map((c, n) => (
              <button key={c.need} type="button" aria-pressed={need === n} className={need === n ? "on" : ""} onClick={() => setNeed(need === n ? null : n)}>
                {c.need}
              </button>
            ))}
          </div>
          <p className="pb-need-out" aria-live="polite">
            {need === null ? "Pick a goal to see which strategies to read first." : "Start with: "}
            {picked.map((id, k) => {
              const s = strategies.find((x) => x.id === id)!;
              return (
                <span key={id}>
                  {k > 0 && ", "}
                  <a href={`#${id}`}>
                    {s.n}. {s.name}
                  </a>
                </span>
              );
            })}
          </p>
        </div>
      </section>

      <nav className="pb-index" aria-label="All twelve strategies">
        {families.map((f) => (
          <div key={f}>
            <span className="lab-kicker">{f}</span>
            <ul>
              {strategies
                .filter((s) => s.family === f)
                .map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className={picked.includes(s.id) ? "hit" : ""}>
                      <b>{s.n}</b>
                      <span>{s.name}</span>
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </nav>

      <section className="lab-card pb-types" aria-label="Shared types">
        <span className="lab-kicker">Before the code: three small types</span>
        <p>Every example imports these. A `Cache` is a fast in-memory store, a `Db` is the slow source of truth, and `User` is the data being cached.</p>
        <CodeBlock code={types} file="types.ts" />
      </section>

      {families.map((family) => (
        <section key={family} className="pb-family" aria-labelledby={`fam-${family}`}>
          <header>
            <h2 id={`fam-${family}`}>{familyBlurb[family].title}</h2>
            <p>{familyBlurb[family].text}</p>
          </header>

          {strategies
            .filter((s) => s.family === family)
            .map((s) => (
              <article key={s.id} id={s.id} className={`pb-strategy${picked.includes(s.id) ? " picked" : ""}`}>
                <header className="pb-s-head">
                  <span className="pb-num">{s.n}</span>
                  <div>
                    <h3>{s.name}</h3>
                    <span className="pb-best">Best for: {s.bestFor}</span>
                  </div>
                </header>
                <p className="pb-summary">{s.summary}</p>

                <div className="pb-s-grid">
                  <div className="pb-visual">{s.policy ? <EvictionLab policy={s.policy} /> : <StrategyFlow s={s} />}</div>

                  <div className="pb-how">
                    <span className="lab-kicker">How it works</span>
                    <ol>
                      {s.how.map((h) => (
                        <li key={h}>{h}</li>
                      ))}
                    </ol>
                    <div className="pb-pc">
                      <div>
                        <span className="lab-kicker good">Strengths</span>
                        <ul>
                          {s.pros.map((p) => (
                            <li key={p}>{p}</li>
                          ))}
                        </ul>
                      </div>
                      <div>
                        <span className="lab-kicker bad">Costs</span>
                        <ul>
                          {s.cons.map((p) => (
                            <li key={p}>{p}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>

                <CodeBlock code={code[s.file]} file={`${s.file}.ts`} />

                <div className="pb-when">
                  <div>
                    <span className="lab-kicker good">Use it when</span>
                    <ul>
                      {s.use.map((u) => (
                        <li key={u}>{u}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <span className="lab-kicker bad">Avoid it when</span>
                    <ul>
                      {s.avoid.map((u) => (
                        <li key={u}>{u}</li>
                      ))}
                    </ul>
                  </div>
                </div>
                <div className="lab-callout warn pb-pitfall">
                  <b>Watch out</b>
                  <span>{s.pitfall}</span>
                </div>
              </article>
            ))}
        </section>
      ))}

      <section className="pb-family" aria-labelledby="compare">
        <header>
          <h2 id="compare">Side by side</h2>
          <p>The same twelve strategies in one table. Eviction and expiry policies decide what to drop, so they answer different questions from the read and write patterns.</p>
        </header>
        <div className="pb-compare lab-card">
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  <th>Strategy</th>
                  <th>Reads</th>
                  <th>Writes</th>
                  <th>Freshness</th>
                  <th>Effort</th>
                  <th>Main risk</th>
                </tr>
              </thead>
              <tbody>
                {comparison.map((r) => {
                  const s = strategies.find((x) => x.id === r.id)!;
                  return (
                    <tr key={r.id}>
                      <th scope="row">
                        <a href={`#${r.id}`}>
                          {s.n}. {s.name}
                        </a>
                      </th>
                      <td>{r.reads}</td>
                      <td>{r.writes}</td>
                      <td>{r.fresh}</td>
                      <td>{r.effort}</td>
                      <td>{r.risk}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="pb-family" aria-labelledby="combine">
        <header>
          <h2 id="combine">Real systems combine them</h2>
          <p>You rarely pick one. A typical production setup layers several, each solving a different problem.</p>
        </header>
        <div className="lab-card pb-combine">
          <ol>
            <li>
              <b>Cache-aside</b> for reads, so the cache is optional and easy to reason about.
            </li>
            <li>
              <b>TTL with jitter</b> on every entry, as a safety net that bounds staleness.
            </li>
            <li>
              <b>LRU eviction</b> so memory stays bounded without tuning.
            </li>
            <li>
              <b>Request coalescing</b> in front of the loader, to stop a stampede on a hot key.
            </li>
            <li>
              <b>Event invalidation</b> for the few data types that must be fresh quickly.
            </li>
            <li>
              <b>An L1 + L2 split</b> once one server isn&apos;t enough.
            </li>
          </ol>
          <div className="pb-links">
            <Link href="/system-design/caching">Caching lesson →</Link>
            <Link href="/system-design/cdn">CDN lesson →</Link>
            <Link href="/system-design/docs/caching-strategies">Written guide →</Link>
            <Link href="/system-design/practice">Practice questions →</Link>
          </div>
        </div>
      </section>
    </div>
  );
}
