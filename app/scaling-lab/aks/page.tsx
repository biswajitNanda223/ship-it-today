import type { Metadata } from "next";
import { AksMap } from "../AksMap";
import { Blueprint, Rules } from "../Sections";
import { SubNav } from "../SubNav";

export const metadata: Metadata = {
  title: "AKS from 0 to 1M users — Scaling Lab",
  description:
    "A live React Flow map of a FastAPI backend, React frontend, Celery workers and broker on Azure Kubernetes Service, with the vertical-to-horizontal breakpoint for every tier.",
};

const sections = [
  ["graph", "Live graph"],
  ["breakpoint", "Breakpoints"],
  ["milestones", "Milestones"],
  ["cpu", "End-to-end CPU"],
  ["blueprint", "Manifests"],
  ["rules", "Decision rules"],
] as const;

export default function AksPage() {
  return (
    <>
      <header className="sl-hero shell">
        <span className="sl-kicker">
          Scaling Lab · Azure Kubernetes Service · backend, frontend, Celery, broker
        </span>
        <h1>
          From 0 to <em>1 million</em> users on AKS
        </h1>
        <p>
          Drag the user count and watch every tier&apos;s CPU, pod count and bottleneck change in
          one live graph. Find the vertical breakpoint, see what moves horizontally first, and see
          what stays vertical for longer.
        </p>
      </header>
      <SubNav sections={sections} ariaLabel="Sections on this page" />
      <div className="shell">
        <AksMap />
        <section id="blueprint" className="sl-sec">
          <span className="sl-kicker">Manifests</span>
          <h2>The manifests that make each stage work</h2>
          <p className="sl-sub">
            Replace the app names. Values follow the numbers in the graph above: pods request what
            the process actually uses, and autoscalers target about 65% CPU so there is room for
            bursts.
          </p>
          <Blueprint />
        </section>
        <section id="rules" className="sl-sec">
          <span className="sl-kicker">Decision rules</span>
          <h2>Vertical or horizontal, tier by tier</h2>
          <Rules />
        </section>
        <p className="sl-foot">
          This is a capacity model, not a benchmark. Every input is editable under Traffic and cost
          assumptions; replace them with numbers measured from your own service. VM sizes, limits
          and prices change, so check current Azure documentation before committing a design.
        </p>
      </div>
    </>
  );
}
