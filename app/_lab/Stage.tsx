"use client";

import { memo, useEffect, useMemo, useRef } from "react";
import type { Badge, Flow, NodeKind, SceneEdge, SceneNode, Tone } from "./types";
import { useReducedMotion } from "./hooks";

export const SCENE_W = 1000;
export const SCENE_H = 560;
const HALF_W = 50;
const HALF_H = 38;

/* ---------- glyphs: simple outline icons, drawn around (0,0) ---------- */

function Glyph({ kind }: { kind: NodeKind }) {
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  switch (kind) {
    case "user":
      return (
        <g {...p}>
          <circle cx="0" cy="-9" r="7" />
          <path d="M-16 17a16 13 0 0 1 32 0z" />
        </g>
      );
    case "client":
      return (
        <g {...p}>
          <rect x="-19" y="-17" width="38" height="25" rx="3" />
          <path d="M-26 15H26l-4 5H-22z" />
        </g>
      );
    case "server":
      return (
        <g {...p}>
          {[-19, -4, 11].map((y) => (
            <g key={y}>
              <rect x="-20" y={y} width="40" height="12" rx="2.5" />
              <circle cx="-12" cy={y + 6} r="1.2" fill="currentColor" />
            </g>
          ))}
        </g>
      );
    case "db":
    case "shard":
      return (
        <g {...p}>
          <ellipse cx="0" cy="-14" rx="17" ry="6" />
          <path d="M-17 -14v26c0 3.5 7.6 6 17 6s17-2.500 17-6v-26" />
          <path d="M-17 -1c0 3.500 7.600 6 17 6s17-2.500 17-6" />
          {kind === "shard" && <path d="M0 -8v22" strokeDasharray="3 3" />}
        </g>
      );
    case "cache":
      return (
        <g {...p}>
          <rect x="-19" y="-19" width="38" height="38" rx="6" />
          <path d="M4 -13L-8 3h8l-4 11 12-16h-8z" fill="currentColor" />
        </g>
      );
    case "lb":
      return (
        <g {...p}>
          <circle cx="-20" cy="0" r="3" fill="currentColor" />
          <path d="M-17 0H-4M-4 0l11-15h13M-4 0h24M-4 0l11 15h13" />
          <circle cx="22" cy="-15" r="2.500" />
          <circle cx="22" cy="0" r="2.500" />
          <circle cx="22" cy="15" r="2.500" />
        </g>
      );
    case "queue":
      return (
        <g {...p}>
          {[-22, -8, 6].map((x, i) => (
            <rect key={x} x={x} y="-10" width="12" height="20" rx="2" fill={i === 2 ? "none" : "currentColor"} fillOpacity={i === 2 ? 0 : 0.18 + i * 0.12} />
          ))}
          <path d="M24 0h6m-3-3l3 3-3 3" />
        </g>
      );
    case "cdn":
      return (
        <g {...p}>
          <circle cx="0" cy="0" r="18" />
          <ellipse cx="0" cy="0" rx="8" ry="18" />
          <path d="M-18 0h36M-14 -9h28M-14 9h28" />
        </g>
      );
    case "dns":
      return (
        <g {...p}>
          <rect x="-21" y="-15" width="42" height="30" rx="4" />
          <text x="0" y="5" textAnchor="middle" fontSize="13" fontWeight="800" fill="currentColor" stroke="none" fontFamily="var(--font-mono), monospace">
            DNS
          </text>
        </g>
      );
    case "router":
      return (
        <g {...p}>
          <rect x="-22" y="-3" width="44" height="17" rx="4" />
          <path d="M-12 -3l-6 -15M12 -3l6 -15" />
          <circle cx="-11" cy="5.500" r="1.400" fill="currentColor" />
          <circle cx="-3" cy="5.500" r="1.400" fill="currentColor" />
          <circle cx="5" cy="5.500" r="1.400" fill="currentColor" />
        </g>
      );
    case "switch":
      return (
        <g {...p}>
          <rect x="-24" y="-10" width="48" height="22" rx="4" />
          {[-16, -6, 4, 14].map((x) => (
            <rect key={x} x={x - 3} y="-3" width="6" height="8" rx="1" />
          ))}
        </g>
      );
    case "cloud":
      return <path {...p} d="M-18 12a10 10 0 0 1 1-20 13 13 0 0 1 25-3 11 11 0 0 1 8 23z" />;
    case "worker":
      return (
        <g {...p}>
          <circle cx="0" cy="0" r="8" />
          {Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4;
            return <path key={i} d={`M${Math.cos(a) * 12} ${Math.sin(a) * 12}L${Math.cos(a) * 18} ${Math.sin(a) * 18}`} strokeWidth="4" />;
          })}
        </g>
      );
  }
}

/* ---------- routing: shortest path through the graph ---------- */

function pathBetween(from: string, to: string, edges: SceneEdge[]): string[] {
  if (from === to) return [from];
  const adj = new Map<string, string[]>();
  for (const e of edges) {
    adj.set(e.from, [...(adj.get(e.from) ?? []), e.to]);
    adj.set(e.to, [...(adj.get(e.to) ?? []), e.from]);
  }
  const prev = new Map<string, string>([[from, ""]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift() as string;
    if (cur === to) break;
    for (const n of adj.get(cur) ?? []) {
      if (!prev.has(n)) {
        prev.set(n, cur);
        queue.push(n);
      }
    }
  }
  if (!prev.has(to)) return [from, to];
  const out = [to];
  while (out[0] !== from) out.unshift(prev.get(out[0]) as string);
  return out;
}

interface Pt {
  x: number;
  y: number;
}

/** Builds the polyline for a flow, trimmed to the tile borders and nudged sideways so two-way traffic doesn't overlap. */
function buildPath(ids: string[], byId: Map<string, SceneNode>, side: number): { d: string; mid: Pt; pts: Pt[] } {
  const raw = ids.map((id) => byId.get(id)).filter(Boolean) as SceneNode[];
  const pts: Pt[] = [];
  for (let i = 0; i < raw.length - 1; i++) {
    const a = raw[i];
    const b = raw[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const L = Math.hypot(dx, dy) || 1;
    const ux = dx / L;
    const uy = dy / L;
    const nx = -uy * 9 * side;
    const ny = ux * 9 * side;
    // distance from centre to the tile border along this direction
    const t = Math.min(HALF_W / (Math.abs(ux) || 1e-6), HALF_H / (Math.abs(uy) || 1e-6)) + 7;
    const s = i === 0 ? t : 0;
    const e = i === raw.length - 2 ? t : 0;
    pts.push({ x: a.x + ux * s + nx, y: a.y + uy * s + ny });
    pts.push({ x: b.x - ux * e + nx, y: b.y - uy * e + ny });
  }
  const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
  const first = pts[0] ?? { x: 0, y: 0 };
  const last = pts[pts.length - 1] ?? first;
  return { d, pts, mid: { x: (first.x + last.x) / 2, y: (first.y + last.y) / 2 } };
}

const fmt = (n: number) => n.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");

/* ---------- the stage ---------- */

interface StageProps {
  nodes: SceneNode[];
  edges: SceneEdge[];
  active?: string[];
  dim?: string[];
  flows: Flow[];
  badges?: Badge[];
  /** changes whenever the flows should restart from the beginning */
  runKey: string | number;
  speed?: number;
  paused?: boolean;
  onNodeClick?: (id: string) => void;
}

function StageImpl({ nodes, edges, active = [], dim = [], flows, badges = [], runKey, speed = 1, paused = false }: StageProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();
  const byId = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const activeSet = useMemo(() => new Set(active), [active]);
  const dimSet = useMemo(() => new Set(dim), [dim]);

  const routed = useMemo(
    () =>
      flows.map((f) => {
        const ids = pathBetween(f.from, f.to, edges);
        const side = f.from < f.to ? 1 : -1;
        return { f, ...buildPath(ids, byId, side) };
      }),
    [flows, edges, byId],
  );

  // SMIL timelines belong to the <svg>: restart the clock whenever the step changes.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    try {
      svg.setCurrentTime(0);
      if (paused) svg.pauseAnimations();
      else svg.unpauseAnimations();
    } catch {
      /* SMIL unavailable: the static lines still tell the story */
    }
  }, [runKey, paused]);

  const cycle = Math.max(2.6, routed.filter((r) => r.pts.length >= 2).length * 0.85) / speed;

  return (
    <svg ref={svgRef} className="lab-svg" viewBox={`0 0 ${SCENE_W} ${SCENE_H}`} role="img" aria-label="Animated architecture diagram" preserveAspectRatio="xMidYMid meet">
      <defs>
        <pattern id="lab-grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" className="lab-grid-line" />
        </pattern>
      </defs>
      <rect width={SCENE_W} height={SCENE_H} fill="url(#lab-grid)" />

      {/* topology */}
      <g>
        {edges.map((e) => {
          const a = byId.get(e.from);
          const b = byId.get(e.to);
          if (!a || !b) return null;
          return <line key={`${e.from}-${e.to}`} className={`lab-edge${e.dashed ? " dashed" : ""}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
        })}
      </g>

      {/* flows */}
      <g key={`flows-${runKey}`}>
        {routed.map(({ f, d, mid, pts }, i) => {
          // a host working on its own (no path to draw): show what it is doing next to the node
          if (pts.length < 2) {
            const at = byId.get(f.from);
            if (!at || !f.label) return null;
            return (
              <g key={`${f.from}-self-${i}`} transform={`translate(${at.x} ${at.y + HALF_H + 56})`} className={`tone-${f.tone}`}>
                <g className="lab-flow-label">
                  <rect x={-(f.label.length * 3.6 + 9)} y="-10" width={f.label.length * 7.2 + 18} height="20" rx="10" />
                  <text textAnchor="middle" y="4">
                    {f.label}
                  </text>
                </g>
              </g>
            );
          }
          const n = routed.filter((r) => r.pts.length >= 2).length;
          const slot = n === 1 ? 0 : (i / n) * 0.78;
          const len = Math.min(0.36, 0.8 / n + 0.14);
          const s = Math.min(slot, 0.9 - len);
          const e = s + len;
          const kp = `0;0;1;1`;
          const kt = `0;${fmt(s)};${fmt(e)};1`;
          const ot = `0;${fmt(s)};${fmt(s + 0.015)};${fmt(e)};${fmt(Math.min(e + 0.03, 0.999))};1`;
          const last = pts[pts.length - 1];
          const prevPt = pts[pts.length - 2] ?? last;
          const ang = (Math.atan2(last.y - prevPt.y, last.x - prevPt.x) * 180) / Math.PI;
          return (
            <g key={`${f.from}-${f.to}-${i}`} className={`lab-flow tone-${f.tone}`} style={{ animationDelay: `${i * 70}ms` }}>
              <path d={d} className="lab-flow-line" />
              <path d="M-9 -6L2 0L-9 6z" className="lab-flow-arrow" transform={`translate(${last.x} ${last.y}) rotate(${ang})`} />
              {!reduce && (
                <g className="lab-packet" opacity="0">
                  <circle r="7" className="lab-packet-dot" />
                  <circle r="11" className="lab-packet-halo" />
                  <animateMotion dur={`${cycle}s`} repeatCount="indefinite" path={d} keyPoints={kp} keyTimes={kt} calcMode="linear" />
                  <animate attributeName="opacity" dur={`${cycle}s`} repeatCount="indefinite" values="0;0;1;1;0;0" keyTimes={ot} />
                </g>
              )}
              {f.label && (
                <g transform={`translate(${mid.x} ${mid.y - 18})`}>
                  <g className="lab-flow-label">
                    <rect x={-(f.label.length * 3.6 + 9)} y="-10" width={f.label.length * 7.2 + 18} height="20" rx="10" />
                    <text textAnchor="middle" y="4">
                      {f.label}
                    </text>
                  </g>
                </g>
              )}
            </g>
          );
        })}
      </g>

      {/* nodes */}
      {nodes.map((n) => {
        const isActive = activeSet.has(n.id);
        const isDim = dimSet.has(n.id);
        const badge = badges.filter((b) => b.node === n.id);
        return (
          <g key={n.id} transform={`translate(${n.x} ${n.y})`} className={`lab-node kind-${n.kind}${isActive ? " is-active" : ""}${isDim ? " is-dim" : ""}`}>
            <rect className="lab-node-shadow" x={-HALF_W + 6} y={-HALF_H + 6} width={HALF_W * 2} height={HALF_H * 2} rx="10" />
            <rect className="lab-node-body" x={-HALF_W} y={-HALF_H} width={HALF_W * 2} height={HALF_H * 2} rx="10" />
            <g className="lab-node-glyph">
              <Glyph kind={n.kind} />
            </g>
            <text className="lab-node-label" y={HALF_H + 20} textAnchor="middle">
              {n.label}
            </text>
            {n.sub && (
              <text className="lab-node-sub" y={HALF_H + 36} textAnchor="middle">
                {n.sub}
              </text>
            )}
            {badge.map((b, i) => (
              <g key={b.text} transform={`translate(0 ${-HALF_H - 18 - i * 26})`}>
                <g className={`lab-badge tone-${b.tone ?? "ctl"}`}>
                  <rect x={-(b.text.length * 3.7 + 10)} y="-11" width={b.text.length * 7.4 + 20} height="22" rx="11" />
                  <text textAnchor="middle" y="4">
                    {b.text}
                  </text>
                </g>
              </g>
            ))}
          </g>
        );
      })}
    </svg>
  );
}

export const Stage = memo(StageImpl);
export type { Tone };
