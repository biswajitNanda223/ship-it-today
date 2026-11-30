import { designLessons } from "./data/design";
import { protocolLessons } from "./data/protocols";
import type { Mode } from "./types";

/** Light-weight, serialisable index of every lesson: what the sidebar, search and home page need. */
export interface CatalogItem {
  mode: Mode;
  slug: string;
  href: string;
  title: string;
  blurb: string;
  group: string;
  meta: string;
  keywords: string;
}

export const catalog: CatalogItem[] = [
  ...designLessons.map<CatalogItem>((l) => ({
    mode: "design",
    slug: l.slug,
    href: `/lab/design/${l.slug}`,
    title: l.title,
    blurb: l.blurb,
    group: l.module,
    meta: `${l.minutes} min · ${l.level}`,
    keywords: l.learn.join(" ").toLowerCase(),
  })),
  ...protocolLessons.map<CatalogItem>((l) => ({
    mode: "protocols",
    slug: l.slug,
    href: `/lab/protocols/${l.slug}`,
    title: `${l.name} — ${l.full}`,
    blurb: l.blurb,
    group: l.group[0].toUpperCase() + l.group.slice(1),
    meta: `${l.stages.length} stages`,
    keywords: `${l.name} ${l.takeaways.join(" ")}`.toLowerCase(),
  })),
];

export const modeLabel: Record<Mode, string> = { design: "Design", protocols: "Protocols" };
