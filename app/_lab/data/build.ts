import type { DesignStep, Flow, MetricDef, NodeKind, SceneNode } from "../types";

/* Compact builders shared by the larger content files. */
export const n = (id: string, kind: NodeKind, label: string, x: number, y: number, sub?: string): SceneNode => ({ id, kind, label, x, y, sub });
export const m = (key: string, label: string, unit?: string, lowerIsBetter?: boolean, decimals?: number): MetricDef => ({ key, label, unit, lowerIsBetter, decimals });
export const f = (from: string, to: string, tone: Flow["tone"], label?: string): Flow => ({ from, to, tone, label });
type Opt = Partial<Omit<DesignStep, "title" | "short" | "body">>;
export const s = (title: string, short: string, body: string[], o: Opt = {}): DesignStep => ({ title, short, body, active: [], flows: [], ...o });
