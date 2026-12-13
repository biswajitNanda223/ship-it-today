import type { Metadata } from "next";
import { SectionNav } from "../_shared/SectionNav";
import "../scaling-lab/scaling-lab.css";
import "./transformer.css";

export const metadata: Metadata = {
  title: "Attention Is All You Need, explained — Transformer Lab",
  description:
    "Transformers from first principles with animations: embeddings, positional encoding, dot product vs cosine vs Euclidean similarity, self-attention, multi-head attention, the full architecture, and how one next word is predicted.",
};

const links = [{ label: "Attention explained", href: "/transformer" }] as const;
const side = [{ label: "Scaling Lab →", href: "/scaling-lab" }] as const;

export default function TransformerLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="course-page sl tf">
      <SectionNav
        brandSuffix="transformer lab"
        links={links}
        side={side}
        ariaLabel="Transformer Lab"
      />
      {children}
    </main>
  );
}
