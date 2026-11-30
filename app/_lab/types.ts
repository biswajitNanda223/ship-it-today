export type Mode = "design" | "protocols";

export type NodeKind =
  | "user"
  | "client"
  | "server"
  | "db"
  | "cache"
  | "lb"
  | "queue"
  | "cdn"
  | "dns"
  | "router"
  | "cloud"
  | "worker"
  | "shard"
  | "switch";

export type Tone = "req" | "res" | "hit" | "miss" | "err" | "data" | "ctl";

export interface SceneNode {
  id: string;
  kind: NodeKind;
  label: string;
  sub?: string;
  /** coordinates inside the 1000 x 560 scene */
  x: number;
  y: number;
}

export interface SceneEdge {
  from: string;
  to: string;
  dashed?: boolean;
}

export interface Flow {
  from: string;
  to: string;
  tone: Tone;
  label?: string;
}

export interface Badge {
  node: string;
  text: string;
  tone?: Tone;
}

/* ---------- design lessons ---------- */

export interface DesignStep {
  title: string;
  short: string;
  body: string[];
  callout?: { kind: "insight" | "tip" | "warn"; text: string };
  active: string[];
  dim?: string[];
  flows: Flow[];
  badges?: Badge[];
  /** metric key -> value shown in the metric bar */
  metrics?: Record<string, number>;
  changes?: string[];
}

export interface MetricDef {
  key: string;
  label: string;
  unit?: string;
  decimals?: number;
  /** lower is better, used to colour deltas */
  lowerIsBetter?: boolean;
}

export interface DesignLesson {
  slug: string;
  module: string;
  title: string;
  blurb: string;
  minutes: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  nodes: SceneNode[];
  edges: SceneEdge[];
  metricDefs: MetricDef[];
  steps: DesignStep[];
  learn: string[];
}

/* ---------- protocol lessons ---------- */

export interface Field {
  name: string;
  /** hex bytes, no separators */
  hex: string;
  value: string;
  note?: string;
}

export interface Layer {
  name: string;
  fields: Field[];
}

export interface Packet {
  /** seconds from the start of the exchange */
  t: number;
  src: string;
  dst: string;
  proto: string;
  info: string;
  size: number;
  tone: Tone;
  layers?: Layer[];
  /** plain-English explanation shown next to the decoded bytes */
  explain?: string;
}

export interface Stage {
  title: string;
  short: string;
  body: string;
  packets: Packet[];
}

export interface ProtocolLesson {
  slug: string;
  group: "core" | "application" | "security";
  name: string;
  full: string;
  blurb: string;
  facts: [string, string][];
  nodes: SceneNode[];
  edges: SceneEdge[];
  stages: Stage[];
  takeaways: string[];
  /** OSI layers this protocol lives at (1 physical … 7 application) */
  osi?: number[];
}
