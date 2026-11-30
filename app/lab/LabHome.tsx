"use client";

import Link from "next/link";
import type { CatalogItem } from "./catalog";
import { Stage } from "./Stage";
import { usePrefs } from "./store";
import type { Flow, SceneEdge, SceneNode } from "./types";

export interface Preview {
  nodes: SceneNode[];
  edges: SceneEdge[];
  active: string[];
  flows: Flow[];
}

export function LabHome({ catalog, previews }: { catalog: CatalogItem[]; previews: { design: Preview; protocols: Preview } }) {
  const { done, last, speed } = usePrefs();
  const lastItem = last ? catalog.find((c) => `${c.mode}/${c.slug}` === last) : undefined;
  const count = (m: CatalogItem["mode"]) => catalog.filter((c) => c.mode === m).length;
  const finished = (m: CatalogItem["mode"]) => catalog.filter((c) => c.mode === m && done[`${c.mode}/${c.slug}`]).length;

  return (
    <div className="lab-home-page">
      <section className="lab-hero">
        <span className="lab-kicker">
          <i className="lab-live" /> Systems Lab
        </span>
        <h1>
          Watch systems <em>work.</em>
        </h1>
        <p>
          Two labs, one place. Step through how real architectures scale and fail, then drop down to the wire and read the packets byte by byte. Everything is interactive, runs in your browser, and keeps working offline.
        </p>
        <div className="lab-hero-actions">
          {lastItem ? (
            <Link className="lab-btn primary big" href={lastItem.href}>
              Continue: {lastItem.title.split(" — ")[0]} →
            </Link>
          ) : (
            <Link className="lab-btn primary big" href={catalog.find((c) => c.mode === "design")?.href ?? "/lab"}>
              Start with Design →
            </Link>
          )}
          <Link className="lab-btn big" href={catalog.find((c) => c.mode === "protocols")?.href ?? "/lab"}>
            Explore protocols
          </Link>
        </div>
      </section>

      <section className="lab-modecards">
        {(["design", "protocols"] as const).map((m) => (
          <Link key={m} href={catalog.find((c) => c.mode === m)?.href ?? "/lab"} className={`lab-modecard ${m}`}>
            <div className="lab-modecard-art" aria-hidden="true">
              <Stage nodes={previews[m].nodes} edges={previews[m].edges} active={previews[m].active} flows={previews[m].flows} runKey={m} speed={speed} />
            </div>
            <div className="lab-modecard-copy">
              <span className="lab-kicker">{m === "design" ? "Design studio" : "Protocol explorer"}</span>
              <h2>{m === "design" ? "Scale it, break it, fix it" : "Every packet, decoded"}</h2>
              <p>
                {m === "design"
                  ? "Load balancers, caches, shards, replicas and queues as step-through diagrams with live latency, load and error metrics."
                  : "ARP to TLS: follow each exchange in a network view or a sequence diagram, then open any packet to read its bytes field by field."}
              </p>
              <span className="lab-pill">
                {finished(m)}/{count(m)} finished
              </span>
            </div>
          </Link>
        ))}
      </section>

      {(["design", "protocols"] as const).map((m) => (
        <section key={m} className="lab-index" aria-labelledby={`idx-${m}`}>
          <h2 id={`idx-${m}`}>{m === "design" ? "System design lessons" : "Protocol lessons"}</h2>
          <div className="lab-grid">
            {catalog
              .filter((c) => c.mode === m)
              .map((c, i) => {
                const isDone = done[`${c.mode}/${c.slug}`];
                return (
                  <Link key={c.href} href={c.href} className={`lab-tile${isDone ? " done" : ""}`}>
                    <span className="lab-tile-no">{String(i + 1).padStart(2, "0")}</span>
                    <b>{c.title}</b>
                    <p>{c.blurb}</p>
                    <span className="lab-tile-meta">
                      {c.group} · {c.meta}
                      {isDone && <i> ✓</i>}
                    </span>
                  </Link>
                );
              })}
          </div>
        </section>
      ))}
    </div>
  );
}
