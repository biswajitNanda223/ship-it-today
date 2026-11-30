import type { Metadata } from "next";
import { DocsIndex } from "../../_lab/docs/DocsIndex";
import { networkingDocs } from "../../_lab/docs/networkingDocs";

export const metadata: Metadata = { title: "Docs" };

export default function DocsPage() {
  return <DocsIndex docs={networkingDocs} base="/protocols/docs" title="Networking" accent="guides." intro="Byte-by-byte breakdowns of the headers and messages that run the internet, with worked examples, real checksums and a troubleshooting toolkit." />;
}
