import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import { CachingPlaybook } from "../../../_lab/playbooks/caching/CachingPlaybook";
import { strategies } from "../../../_lab/playbooks/caching/strategies";

export const metadata: Metadata = {
  title: "Caching strategies playbook",
  description: "Twelve caching strategies with animated flows, live eviction simulators, tested TypeScript implementations and the trade-offs that decide when to use each.",
};

// The examples are real, type-checked modules. Read them at build time so the page shows exactly the code that is tested.
const dir = join(process.cwd(), "app/_lab/playbooks/caching/snippets");
const read = (file: string) => readFileSync(join(dir, `${file}.ts`), "utf8");

export default function CachingPlaybookPage() {
  const code = Object.fromEntries(strategies.map((s) => [s.file, read(s.file)]));
  return <CachingPlaybook code={code} types={read("types")} />;
}
