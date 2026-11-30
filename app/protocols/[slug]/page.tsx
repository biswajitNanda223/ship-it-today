import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { protocolCatalog } from "../../_lab/catalog";
import { getProtocol } from "../../_lab/data/protocols";
import { ProtocolLessonView } from "../../_lab/ProtocolLessonView";

type Params = { slug: string };

export const dynamicParams = false;
export function generateStaticParams(): Params[] {
  return protocolCatalog.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const item = protocolCatalog.find((c) => c.slug === slug);
  return item ? { title: item.title, description: item.blurb, alternates: { canonical: item.href } } : {};
}

export default async function ProtocolPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const index = protocolCatalog.findIndex((c) => c.slug === slug);
  const lesson = getProtocol(slug);
  if (index < 0 || !lesson) notFound();
  const link = (i: number) => (protocolCatalog[i] ? { href: protocolCatalog[i].href, title: protocolCatalog[i].title.split(" — ")[0] } : undefined);
  return <ProtocolLessonView lesson={lesson} index={index} total={protocolCatalog.length} prev={link(index - 1)} next={link(index + 1)} />;
}
