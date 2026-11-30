import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DocView } from "../../../_lab/docs/DocView";
import { systemDesignDocs } from "../../../_lab/docs/systemDesignDocs";

type Params = { slug: string };

export const dynamicParams = false;
export function generateStaticParams(): Params[] {
  return systemDesignDocs.map((d) => ({ slug: d.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const d = systemDesignDocs.find((x) => x.slug === slug);
  return d ? { title: d.title, description: d.summary, alternates: { canonical: "/system-design/docs/" + d.slug } } : {};
}

export default async function DocPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const i = systemDesignDocs.findIndex((x) => x.slug === slug);
  if (i < 0) notFound();
  const pick = (n: number) => (systemDesignDocs[n] ? { slug: systemDesignDocs[n].slug, title: systemDesignDocs[n].title } : undefined);
  return <DocView doc={systemDesignDocs[i]} base="/system-design/docs" lessonBase="/system-design" prev={pick(i - 1)} next={pick(i + 1)} />;
}
