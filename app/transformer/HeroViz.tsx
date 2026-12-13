"use client";

import { useEffect, useRef, useState } from "react";
import { SENTENCE, forward } from "./math";

const F = forward(SENTENCE, true);
const GAP = 112;
const X0 = 62;

/** A small live picture of attention: each token in turn looks left, with arc thickness equal to the real attention weight. */
export function HeroViz() {
  const [q, setQ] = useState(4);
  const ref = useRef<HTMLDivElement>(null);
  const visible = useRef(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting));
    io.observe(el);
    const id = setInterval(() => {
      if (visible.current && !document.hidden) setQ((v) => (v + 1) % SENTENCE.length);
    }, 2200);
    return () => {
      io.disconnect();
      clearInterval(id);
    };
  }, []);
  const w = F.weights[q];
  return (
    <div className="tf-hero-viz" ref={ref} aria-hidden="true">
      <div className="cap">
        <span>live · attention weights</span>
        <span>
          query: “{SENTENCE[q]}” ({q})
        </span>
      </div>
      <svg viewBox="0 0 560 190">
        {SENTENCE.map((_, j) => {
          if (j === q || j > q) return null;
          const x1 = X0 + q * GAP;
          const x2 = X0 + j * GAP;
          return (
            <path
              key={j}
              d={`M ${x1} 118 Q ${(x1 + x2) / 2} ${118 - 30 - Math.abs(x1 - x2) * 0.28} ${x2} 118`}
              strokeWidth={1.5 + w[j] * 16}
              strokeOpacity={0.2 + w[j] * 1.4}
            />
          );
        })}
        {SENTENCE.map((t, j) => (
          <g key={j} className={`htok${j === q ? " on" : ""}`}>
            <rect x={X0 + j * GAP - 40} y={122} width={80} height={34} rx={9} />
            <text x={X0 + j * GAP} y={144} textAnchor="middle">
              {t}
            </text>
          </g>
        ))}
        {SENTENCE.map((_, j) => (
          <text
            key={j}
            x={X0 + j * GAP}
            y={176}
            textAnchor="middle"
            style={{ font: "600 11px var(--mono)", fill: "var(--muted)" }}
          >
            {j <= q ? `${(w[j] * 100).toFixed(0)}%` : "masked"}
          </text>
        ))}
      </svg>
    </div>
  );
}
