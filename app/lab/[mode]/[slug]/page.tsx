import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { catalog } from "../../catalog";
import { getDesign } from "../../data/design";
import { getProtocol } from "../../data/protocols";
import { DesignLessonView } from "../../DesignLessonView";
import { ProtocolLessonView } from "../../ProtocolLessonView";

type Params = { mode: string; slug: string };

// Every lesson is known at build time, so each one is a static, CDN-cacheable page.
export const dynamicParams = false;
export function generateStaticParams(): Params[] {
  return catalog.map((c) => ({ mode: c.mode, slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { mode, slug } = await params;
  const item = catalog.find((c) => c.mode === mode && c.slug === slug);
  if (!item) return {};
  return { title: item.title, description: item.blurb, alternates: { canonical: item.href } };
}

export default async function LessonPage({ params }: { params: Promise<Params> }) {
  const { mode, slug } = await params;
  const siblings = catalog.filter((c) => c.mode === mode);
  const index = siblings.findIndex((c) => c.slug === slug);
  if (index < 0) notFound();
  const link = (i: number) => (siblings[i] ? { href: siblings[i].href, title: siblings[i].title.split(" — ")[0] } : undefined);
  const nav = { index, total: siblings.length, prev: link(index - 1), next: link(index + 1) };

  if (mode === "design") {
    const lesson = getDesign(slug);
    if (!lesson) notFound();
    return <DesignLessonView lesson={lesson} {...nav} />;
  }
  const lesson = getProtocol(slug);
  if (!lesson) notFound();
  return <ProtocolLessonView lesson={lesson} {...nav} />;
}

