"use client";

import { useEffect, useRef, useState } from "react";
import { useTween } from "./hooks";
import type { MetricDef } from "./types";

function Metric({ def, value }: { def: MetricDef; value: number }) {
  const shown = useTween(value);
  const prev = useRef(value);
  const [dir, setDir] = useState<"" | "good" | "bad">("");
  useEffect(() => {
    if (prev.current === value) return;
    const better = def.lowerIsBetter ? value < prev.current : value > prev.current;
    prev.current = value;
    // flash the tile green/red for a moment so changes are noticed
    const raf = requestAnimationFrame(() => setDir(better ? "good" : "bad"));
    const t = window.setTimeout(() => setDir(""), 1100);
    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [value, def.lowerIsBetter]);
  const dec = def.decimals ?? 0;
  const text = Math.abs(shown) >= 1000 ? Math.round(shown).toLocaleString("en-US") : shown.toFixed(dec);
  return (
    <div className={`lab-metric ${dir}`}>
      <span className="lab-metric-label">{def.label}</span>
      <span className="lab-metric-value">
        {text}
        {def.unit && <small>{def.unit}</small>}
      </span>
    </div>
  );
}

export function MetricBar({ defs, values }: { defs: MetricDef[]; values: Record<string, number> }) {
  return (
    <div className="lab-metrics" role="group" aria-label="Live metrics">
      {defs.map((d) => (
        <Metric key={d.key} def={d} value={values[d.key] ?? 0} />
      ))}
    </div>
  );
}
