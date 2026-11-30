import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocView } from "../../../_lab/docs/DocView";
import { networkingDocs } from "../../../_lab/docs/networkingDocs";

type Params = { slug: string };

export const dynamicParams = false;
export function generateStaticParams(): Params[] {
  return networkingDocs.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const d = networkingDocs.find((x) => x.slug === slug);
  return d ? { title: d.title, description: d.summary, alternates: { canonical: "/protocols/docs/" + d.slug } } : {};
}

export default async function DocPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const i = networkingDocs.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const pick = (n: number) => (networkingDocs[n] ? { slug: networkingDocs[n].slug, title: networkingDocs[n].title } : undefined);
  return <DocView doc={networkingDocs[i]} base="/protocols/docs" lessonBase="/protocols" prev={pick(i - 1)} next={pick(i + 1)} />;
}
