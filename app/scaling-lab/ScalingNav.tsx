"use client";

import { SectionNav } from "../_shared/SectionNav";

const links = [
  { label: "CPU and async", href: "/scaling-lab" },
  { label: "AKS 0 to 1M", href: "/scaling-lab/aks" },
] as const;

const side = [{ label: "API Lab →", href: "/api-lab" }] as const;

/** The Scaling Lab: two pages, one for how CPUs and event loops work, one for scaling on AKS. */
export function ScalingNav() {
  return <SectionNav brandSuffix="scaling lab" links={links} side={side} ariaLabel="Scaling Lab" />;
}
