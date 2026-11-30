import { catalog } from "./catalog";
import { designLessons } from "./data/design";
import { protocolLessons } from "./data/protocols";
import { LabHome, type Preview } from "./LabHome";

export default function LabPage() {
  const d = designLessons.find((l) => l.slug === "load-balancing")!;
  const ds = d.steps[1];
  const p = protocolLessons.find((l) => l.slug === "tcp")!;
  const ps = p.stages[0];
  const previews: { design: Preview; protocols: Preview } = {
    design: { nodes: d.nodes, edges: d.edges, active: ds.active, flows: ds.flows },
    protocols: {
      nodes: p.nodes,
      edges: p.edges,
      active: ["client", "server"],
      flows: ps.packets.map((k) => ({ from: k.src, to: k.dst, tone: k.tone, label: k.proto })),
    },
  };
  return <LabHome catalog={catalog} previews={previews} />;
}
