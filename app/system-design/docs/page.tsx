import type { Metadata } from "next";
import { DocsIndex } from "../../_lab/docs/DocsIndex";
import { systemDesignDocs } from "../../_lab/docs/systemDesignDocs";

export const metadata: Metadata = { title: "Docs" };

export default function DocsPage() {
  return <DocsIndex docs={systemDesignDocs} base="/system-design/docs" title="System design" accent="guides." intro="Written deep-dives that pair with the interactive course: how to scale, cache, shard, queue, secure and design for failure, plus a framework for design interviews." />;
}
