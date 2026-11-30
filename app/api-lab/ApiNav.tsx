"use client";

import { SectionNav } from "../_shared/SectionNav";

/** The API Lab: playgrounds, the services behind them, a reference and a live request runner. */
const links = [
  { label: "API Lab", href: "/api-lab" },
  { label: "REST", href: "/api-lab/rest" },
  { label: "Public APIs", href: "/api-lab/public-apis" },
  { label: "GenAI", href: "/api-lab/genai" },
  { label: "RustGIS", href: "/api-lab/rustgis" },
  { label: "Trading", href: "/api-lab/trading" },
  { label: "Reference", href: "/api-lab/reference" },
  { label: "Try it", href: "/api-lab/try" },
] as const;

const side = [
  { label: "Academy →", href: "/learn" },
  { label: "← Home", href: "/" },
] as const;

export function ApiNav() {
  return <SectionNav brandSuffix="api lab" links={links} side={side} ariaLabel="API Lab" />;
}
