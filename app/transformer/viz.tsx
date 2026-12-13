"use client";

import { useEffect, useRef, useState } from "react";
import type { Vec } from "./math";

/** True once the element has scrolled into view. Used to start entrance animations. */
export function useInView<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return [ref, seen];
}

/** A signed bar: grows right for positive values and left for negative, from a centre line. Only transform animates. */
export function SignedBar({ v, max = 2, tone }: { v: number; max?: number; tone?: string }) {
  const m = Math.min(1, Math.abs(v) / max);
  return (
    <span className="tf-sbar" aria-hidden="true">
      <i className="mid" />
      <i
        className={v >= 0 ? "pos" : "neg"}
        style={{ transform: `scaleX(${m})`, background: tone }}
      />
    </span>
  );
}

/** A vector shown as labelled signed bars. */
export function VecBars({
  vec,
  labels,
  max = 2,
  tone,
}: {
  vec: Vec;
  labels: readonly string[];
  max?: number;
  tone?: string;
}) {
  return (
    <div className="tf-vec">
      {vec.map((x, i) => (
        <div key={labels[i]} className="tf-vrow">
          <span>{labels[i]}</span>
          <SignedBar v={x} max={max} tone={tone} />
          <b className="num">{x.toFixed(2)}</b>
        </div>
      ))}
    </div>
  );
}

/** A probability bar: width is a scaleX so it animates on the compositor. */
export function ProbBar({ p, on = true, tone }: { p: number; on?: boolean; tone?: string }) {
  return (
    <span className="tf-pbar" aria-hidden="true">
      <i
        style={{ transform: `scaleX(${on ? Math.max(0, Math.min(1, p)) : 0})`, background: tone }}
      />
    </span>
  );
}

export const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : x < 0 ? "−∞" : "∞");
export const vecText = (v: Vec, d = 2) => `[${v.map((x) => fmt(x, d)).join(", ")}]`;
