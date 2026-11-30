"use client";

import { SectionNav } from "../_shared/SectionNav";

/** The Academy: design-interview and data tracks. Everything API-related lives in the API Lab. */
const links = [
  { label: "Academy", href: "/learn" },
  { label: "HLD", href: "/learn/hld" },
  { label: "LLD", href: "/learn/lld" },
  { label: "OOD Lab", href: "/learn/ood" },
  { label: "Diagrams", href: "/learn/diagrams" },
  { label: "Patterns", href: "/learn/patterns" },
  { label: "Data", href: "/learn/ddia" },
] as const;

const side = [
  { label: "API Lab →", href: "/api-lab" },
  { label: "← Home", href: "/" },
] as const;

export function LearnNav() {
  return <SectionNav brandSuffix="academy" links={links} side={side} ariaLabel="Academy" />;
}
