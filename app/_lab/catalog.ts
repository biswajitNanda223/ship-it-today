import { designLessons, designModules } from "./data/design";
import { protocolLessons } from "./data/protocols";
import { networkingDocs } from "./docs/networkingDocs";
import { systemDesignDocs } from "./docs/systemDesignDocs";
import { strategies } from "./playbooks/caching/strategies";
import type { Mode } from "./types";

/** Light-weight, serialisable index of every lesson: what the sidebar, search and home pages need. */
export interface CatalogItem {
  mode: Mode;
  slug: string;
  href: string;
  title: string;
  blurb: string;
  group: string;
  /** protocol group id, used by the protocol list filters */
  groupId?: string;
  meta: string;
  keywords: string;
  osi?: number[];
}

export const designBase = "/system-design";
export const protocolBase = "/protocols";

export const designCatalog: CatalogItem[] = designLessons
  .map<CatalogItem>((l) => ({
    mode: "design",
    slug: l.slug,
    href: `${designBase}/${l.slug}`,
    title: l.title,
    blurb: l.blurb,
    group: l.module,
    meta: `${l.minutes} min · ${l.level}`,
    keywords: l.learn.join(" ").toLowerCase(),
  }))
  .sort((a, b) => designModules.indexOf(a.group) - designModules.indexOf(b.group));

export const protocolCatalog: CatalogItem[] = protocolLessons.map<CatalogItem>((l) => ({
  mode: "protocols",
  slug: l.slug,
  href: `${protocolBase}/${l.slug}`,
  title: `${l.name} — ${l.full}`,
  blurb: l.blurb,
  group: l.group[0].toUpperCase() + l.group.slice(1),
  groupId: l.group,
  meta: `${l.stages.length} stages · L${(l.osi ?? [7]).join("/")}`,
  keywords: `${l.name} ${l.takeaways.join(" ")}`.toLowerCase(),
  osi: l.osi ?? [7],
}));

export const catalog = [...designCatalog, ...protocolCatalog];

const docItem = (mode: Mode, base: string, d: { slug: string; title: string; summary: string; tags: string[]; minutes: number }): CatalogItem => ({
  mode,
  slug: `docs/${d.slug}`,
  href: `${base}/docs/${d.slug}`,
  title: d.title,
  blurb: d.summary,
  group: "Docs",
  meta: `${d.minutes} min read`,
  keywords: d.tags.join(" ").toLowerCase(),
});

export const designDocsCatalog: CatalogItem[] = systemDesignDocs.map((d) => docItem("design", designBase, d));
export const protocolDocsCatalog: CatalogItem[] = networkingDocs.map((d) => docItem("protocols", protocolBase, d));

const playbookBase = `${designBase}/playbooks/caching`;
/** The caching playbook and each of its twelve strategies, so search can jump straight to one. */
export const designPlaybookCatalog: CatalogItem[] = [
  { mode: "design", slug: "playbooks/caching", href: playbookBase, title: "Caching strategies playbook", blurb: "Twelve strategies with animated flows and tested TypeScript", group: "Playbook", meta: "12 strategies", keywords: "cache caching playbook typescript" },
  ...strategies.map<CatalogItem>((s) => ({ mode: "design", slug: `playbooks/caching#${s.id}`, href: `${playbookBase}#${s.id}`, title: `${s.n}. ${s.name}`, blurb: s.summary, group: "Playbook", meta: s.family, keywords: `${s.bestFor} cache caching`.toLowerCase() })),
];
