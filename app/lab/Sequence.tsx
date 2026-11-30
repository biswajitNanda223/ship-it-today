"use client";

import { useMemo } from "react";
import type { Packet, SceneNode } from "./types";

const COL = 150;
const ROW = 46;
const TOP = 70;

/** A sequence diagram drawn from the packet list. */
export function Sequence({ nodes, packets, current, selected, onSelect }: { nodes: SceneNode[]; packets: { p: Packet; stage: number }[]; current: number; selected: number; onSelect: (i: number) => void }) {
  const actors = useMemo(() => {
    const used = new Set(packets.flatMap(({ p }) => [p.src, p.dst]));
    const list = nodes.filter((n) => used.has(n.id) || packets.length === 0);
    return list.length ? list : nodes;
  }, [nodes, packets]);
  const x = (id: string) => 90 + Math.max(0, actors.findIndex((a) => a.id === id)) * COL;
  const width = Math.max(560, 180 + (actors.length - 1) * COL);
  const height = TOP + Math.max(packets.length, 3) * ROW + 30;

  return (
    <svg className="lab-seq" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Sequence diagram of the packets so far" style={{ minWidth: Math.min(width, 520) }}>
      <defs>
        <marker id="seq-head" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse">
          <path d="M0 0L10 5L0 10z" fill="currentColor" />
        </marker>
      </defs>
      {actors.map((a) => (
        <g key={a.id}>
          <line className="seq-life" x1={x(a.id)} y1={TOP - 16} x2={x(a.id)} y2={height - 10} />
          <g transform={`translate(${x(a.id)} 26)`} className="seq-actor">
            <rect x="-58" y="-18" width="116" height="38" rx="9" />
            <text textAnchor="middle" y="-1">
              {a.label}
            </text>
            {a.sub && (
              <text textAnchor="middle" y="12" className="sub">
                {a.sub}
              </text>
            )}
          </g>
        </g>
      ))}
      {packets.map(({ p, stage }, i) => {
        const y = TOP + i * ROW + 16;
        const x1 = x(p.src);
        const x2 = x(p.dst);
        const self = x1 === x2;
        const isNow = stage === current;
        return (
          <g key={i} className={`seq-msg tone-${p.tone}${isNow ? " now" : ""}${selected === i ? " sel" : ""}`} onClick={() => onSelect(i)} role="button" tabIndex={0} onKeyDown={(e) => (e.key === "Enter" ? onSelect(i) : undefined)} aria-label={`${p.proto}: ${p.info}`}>
            <rect className="hit" x="0" y={y - 20} width={width} height={ROW} />
            {self ? (
              <path d={`M${x1} ${y - 6}h26v14h-24`} fill="none" markerEnd="url(#seq-head)" />
            ) : (
              <line x1={x1 + (x2 > x1 ? 3 : -3)} y1={y} x2={x2 + (x2 > x1 ? -3 : 3)} y2={y} markerEnd="url(#seq-head)" />
            )}
            <text x={(x1 + x2) / 2 + (self ? 40 : 0)} y={y - 7} textAnchor="middle" className="lbl">
              {p.info.length > 38 ? `${p.info.slice(0, 37)}…` : p.info}
            </text>
            <text x="6" y={y + 4} className="t">
              {p.t.toFixed(3)}s
            </text>
          </g>
        );
      })}
    </svg>
  );
}
