import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { designCatalog } from "../../_lab/catalog";
import { getDesign } from "../../_lab/data/design";
import { DesignLessonView } from "../../_lab/DesignLessonView";

type Params = { slug: string };

// Every lesson is known at build time, so each one is a static, CDN-cacheable page.
export const dynamicParams = false;
export function generateStaticParams(): Params[] {
  return designCatalog.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const item = designCatalog.find((c) => c.slug === slug);
  return item ? { title: item.title, description: item.blurb, alternates: { canonical: item.href } } : {};
}

export default async function LessonPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const index = designCatalog.findIndex((c) => c.slug === slug);
  const lesson = getDesign(slug);
  if (index < 0 || !lesson) notFound();
  const link = (i: number) => (designCatalog[i] ? { href: designCatalog[i].href, title: designCatalog[i].title } : undefined);
  return <DesignLessonView lesson={lesson} index={index} total={designCatalog.length} prev={link(index - 1)} next={link(index + 1)} />;
}
