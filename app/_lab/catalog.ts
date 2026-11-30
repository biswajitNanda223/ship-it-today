import { designLessons, designModules } from "./data/design";
import { protocolLessons } from "./data/protocols";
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
