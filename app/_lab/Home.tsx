"use client";

import Link from "next/link";
import { useState } from "react";
import type { CatalogItem } from "./catalog";
import { useT } from "./i18n";
import { Stage } from "./Stage";
import { usePrefs } from "./store";
import type { Flow, SceneEdge, SceneNode } from "./types";

export interface Preview {
  nodes: SceneNode[];
  edges: SceneEdge[];
  active: string[];
  flows: Flow[];
}

interface Props {
  product: "design" | "protocols";
  items: CatalogItem[];
  preview: Preview;
  /** module / group order */
  groups: string[];
}

export function Home({ product, items, preview, groups }: Props) {
  const { done, last, speed } = usePrefs();
  const t = useT();
  const design = product === "design";
  const [filter, setFilter] = useState("all");
  const lastItem = last ? items.find((c) => `${c.mode}/${c.slug}` === last) : undefined;
  const start = lastItem ?? items[0];
  const finished = items.filter((c) => done[`${c.mode}/${c.slug}`]).length;
  const shown = items.filter((c) => filter === "all" || c.group === filter);

  return (
    <div className="lab-home-page">
      <section className="lab-hero">
        <span className="lab-kicker">
          <i className="lab-live" /> {design ? "System design" : "Internet protocols"}
        </span>
        <h1>
          {design ? (
            <>
              Design it. <em>Scale it.</em>
            </>
          ) : (
            <>
              Watch the internet <em>work.</em>
            </>
          )}
        </h1>
        <p>
          {design
            ? "An interactive course where every idea is an animated diagram you step through: load balancing, caching, sharding, consensus, queues and whole-system designs, from one server to millions of users."
            : "Interactive lessons that animate packets as they cross the network. Follow each exchange as a diagram or a sequence, then open any packet and read its bytes, field by field."}
        </p>
        <div className="lab-hero-actions">
          <Link className="lab-btn primary big" href={start.href}>
            {lastItem ? `${t("next")}: ${start.title.split(" — ")[0]}` : t("learn")} →
          </Link>
          {design ? (
            <>
              <Link className="lab-btn big" href="/system-design/practice">
                {t("practice")}
              </Link>
              <Link className="lab-btn big" href="/system-design/design-lab">
                {t("designLab")}
              </Link>
            </>
          ) : (
            <Link className="lab-btn big" href="/system-design">
              System design →
            </Link>
          )}
        </div>
        <div className="lab-hero-stats" aria-label="Course size">
          <span>
            <b>{items.length}</b> {design ? t("lessons") : "protocols"}
          </span>
          <span>
            <b>{groups.length}</b> {design ? "modules" : "groups"}
          </span>
          <span>
            <b>{finished}</b> {t("done")}
          </span>
        </div>
      </section>

      <section className="lab-hero-art" aria-hidden="true">
        <Stage nodes={preview.nodes} edges={preview.edges} active={preview.active} flows={preview.flows} runKey={product} speed={speed} />
      </section>

      <section className="lab-index" aria-label="Lessons">
        <div className="lab-filter" role="group">
          <button type="button" className={filter === "all" ? "on" : ""} onClick={() => setFilter("all")}>
            {t("all")} <small>{items.length}</small>
          </button>
          {groups.map((g) => (
            <button key={g} type="button" className={filter === g ? "on" : ""} onClick={() => setFilter(g)}>
              {g} <small>{items.filter((i) => i.group === g).length}</small>
            </button>
          ))}
        </div>
        <div className="lab-grid">
          {shown.map((c, i) => {
            const isDone = done[`${c.mode}/${c.slug}`];
            return (
              <Link key={c.href} href={c.href} className={`lab-tile${isDone ? " done" : ""}`}>
                <span className="lab-tile-no">{String(items.indexOf(c) + 1 || i + 1).padStart(2, "0")}</span>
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
    </div>
  );
}
