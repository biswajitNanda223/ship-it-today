import { designCatalog } from "../_lab/catalog";
import { designLessons, designModules } from "../_lab/data/design";
import { Home } from "../_lab/Home";

export default function SystemDesignHome() {
  const d = designLessons.find((l) => l.slug === "load-balancing")!;
  const s = d.steps[1];
  const groups = designModules.filter((m) => designCatalog.some((c) => c.group === m));
  return <Home product="design" items={designCatalog} groups={groups} preview={{ nodes: d.nodes, edges: d.edges, active: s.active, flows: s.flows }} />;
}
