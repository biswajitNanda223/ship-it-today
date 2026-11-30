import { protocolCatalog } from "../_lab/catalog";
import { protocolLessons } from "../_lab/data/protocols";
import { Home } from "../_lab/Home";

export default function ProtocolsHome() {
  const p = protocolLessons.find((l) => l.slug === "tcp")!;
  const flows = p.stages[0].packets.map((k) => ({ from: k.src, to: k.dst, tone: k.tone, label: k.proto }));
  return <Home product="protocols" items={protocolCatalog} groups={["Core", "Application", "Security"]} preview={{ nodes: p.nodes, edges: p.edges, active: ["client", "server"], flows }} />;
}
