import type { Badge, Flow, SceneEdge, SceneNode } from "../../types";

export type Tag = "new" | "stale" | "dirty" | "gone" | "hot";
export interface Item {
  k: string;
  v: string;
  tag?: Tag;
}
export interface Panel {
  label: string;
  items: Item[];
}
export interface PStep {
  title: string;
  text: string;
  active: string[];
  dim?: string[];
  flows: Flow[];
  badges?: Badge[];
  panels: Panel[];
}
export interface Scenario {
  name: string;
  steps: PStep[];
}
export type Family = "Read" | "Write" | "Eviction" | "Invalidation & scale";

export interface Strategy {
  id: string;
  n: number;
  name: string;
  family: Family;
  /** "best for" in one phrase */
  bestFor: string;
  summary: string;
  how: string[];
  pros: string[];
  cons: string[];
  use: string[];
  avoid: string[];
  pitfall: string;
  /** file in ./snippets, without extension */
  file: string;
  /** strategies 7–9 use the live eviction simulator instead of a flow diagram */
  policy?: "lru" | "lfu" | "ttl";
  nodes: SceneNode[];
  edges: SceneEdge[];
  scenarios: Scenario[];
}
