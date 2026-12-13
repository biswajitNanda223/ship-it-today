"use client";

import { useMemo, useState } from "react";
import {
  D_MODEL,
  FEATURES,
  POS_SCALE,
  SENTENCE,
  TOKEN_EMBED,
  add,
  positionalEncoding,
  scale,
} from "./math";
import { VecBars, fmt, useInView } from "./viz";

/* ---------- tokens → ids → embeddings → + position ---------- */
const IDS: Record<string, number> = { the: 464, cat: 3797, sat: 3332, on: 319 };

export function TokenEmbed() {
  const [sel, setSel] = useState(1);
  const [ref, seen] = useInView<HTMLDivElement>();
  const [showPos, setShowPos] = useState(false);
  const tok = SENTENCE[sel];
  const emb = TOKEN_EMBED[tok];
  const pe = useMemo(() => scale(positionalEncoding(sel, D_MODEL), POS_SCALE), [sel]);
  const sum = add(emb, pe);
  return (
    <div className={`sl-card tf-rise${seen ? " in" : ""}`} ref={ref}>
      <div className="tf-toks" role="group" aria-label="Choose a token">
        {SENTENCE.map((t, i) => (
          <button
            key={i}
            type="button"
            className="tf-tok"
            aria-pressed={sel === i}
            onClick={() => setSel(i)}
          >
            {t}
            <small>
              id {IDS[t]} · pos {i}
            </small>
          </button>
        ))}
      </div>
      <div className="sl-grid sl-g2 sl-mt">
        <div>
          <h3>
            Embedding of “{tok}” <span className="mono">(learned lookup row)</span>
          </h3>
          <VecBars vec={emb} labels={FEATURES} max={1.5} />
          <p style={{ fontSize: 13 }}>
            In a real model each token owns a learned row of 512 to 12,288 numbers. Here there are
            4, named so you can read them. Similar words end up with similar rows because training
            pushes them there.
          </p>
        </div>
        <div>
          <div className="sl-row" style={{ justifyContent: "space-between" }}>
            <h3 style={{ margin: 0 }}>
              {showPos ? `Embedding + position ${sel}` : `Position code for slot ${sel}`}
            </h3>
            <button
              type="button"
              className="sl-btn"
              aria-pressed={showPos}
              onClick={() => setShowPos((v) => !v)}
            >
              {showPos ? "Show position only" : "Add to embedding"}
            </button>
          </div>
          <div className="sl-mt">
            <VecBars
              vec={showPos ? sum : pe}
              labels={FEATURES}
              max={showPos ? 1.5 : 0.4}
              tone={showPos ? undefined : "var(--sl-cyan)"}
            />
          </div>
          <p style={{ fontSize: 13 }}>
            The position code is a fixed pattern of sines and cosines scaled by {POS_SCALE} here.
            The two “the” tokens (slots 0 and 4) have the same embedding but different final
            vectors, which is how the model tells them apart.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- positional encoding explorer ---------- */
const W = 640;
const H = 280;
function heatColor(v: number): string {
  // -1 red, 0 paper, +1 purple
  const t = Math.max(-1, Math.min(1, v));
  const a = t >= 0 ? [108, 66, 239] : [229, 72, 77];
  const base = [246, 244, 239];
  const k = Math.abs(t);
  return `rgb(${base.map((b, i) => Math.round(b + (a[i] - b) * k)).join(",")})`;
}

export function PositionalEncodingLab() {
  const [dModel, setD] = useState(32);
  const [pos, setPos] = useState(6);
  const [dimA, setDimA] = useState(0);
  const positions = 48;
  const grid = useMemo(
    () => Array.from({ length: positions }, (_, p) => positionalEncoding(p, dModel)),
    [dModel],
  );
  const cw = W / dModel;
  const rh = H / positions;
  const code = grid[pos];
  const dimMax = dModel - 1;
  const a = Math.min(dimA, dimMax);
  const wavelength = (2 * Math.PI * Math.pow(10000, (2 * Math.floor(a / 2)) / dModel)).toFixed(1);
  const curve = grid
    .map((row, p) => `${(p / (positions - 1)) * 300},${40 - row[a] * 34}`)
    .join(" ");
  return (
    <div className="sl-grid sl-g2">
      <div className="sl-card">
        <div className="sl-row" style={{ marginBottom: 10 }}>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label htmlFor="pe-d">
              Embedding size d_model<span className="v">{dModel}</span>
            </label>
            <input
              id="pe-d"
              type="range"
              min={8}
              max={64}
              step={8}
              value={dModel}
              onChange={(e) => setD(+e.target.value)}
            />
          </div>
          <div style={{ flex: 1, minWidth: 140 }}>
            <label htmlFor="pe-p">
              Position<span className="v">{pos}</span>
            </label>
            <input
              id="pe-p"
              type="range"
              min={0}
              max={positions - 1}
              value={pos}
              onChange={(e) => setPos(+e.target.value)}
            />
          </div>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="tf-heat"
          role="img"
          aria-label="Heatmap of sinusoidal positional encoding: rows are positions, columns are dimensions"
        >
          {grid.map((row, p) =>
            row.map((v, d) => (
              <rect
                key={`${p}-${d}`}
                x={d * cw}
                y={p * rh}
                width={cw + 0.4}
                height={rh + 0.4}
                fill={heatColor(v)}
              />
            )),
          )}
          <rect
            x={0}
            y={pos * rh}
            width={W}
            height={rh}
            fill="none"
            stroke="#17151d"
            strokeWidth={2}
            style={{ transition: "y 0.25s" }}
          />
          <rect
            x={a * cw}
            y={0}
            width={cw}
            height={H}
            fill="none"
            stroke="#17151d"
            strokeWidth={1.5}
            strokeDasharray="4 3"
          />
        </svg>
        <div className="tf-legend sl-mt">
          <span>−1</span>
          <i />
          <span>+1</span>
          <span style={{ marginLeft: "auto" }}>
            rows: position 0 to {positions - 1}, columns: dimension 0 to {dimMax}
          </span>
        </div>
      </div>
      <div className="sl-card">
        <label htmlFor="pe-a">
          Follow dimension<span className="v">{a}</span>
        </label>
        <input
          id="pe-a"
          type="range"
          min={0}
          max={dimMax}
          value={a}
          onChange={(e) => setDimA(+e.target.value)}
        />
        <svg
          viewBox="0 0 300 80"
          className="tf-heat"
          style={{ marginTop: 10 }}
          role="img"
          aria-label={`Value of dimension ${a} across positions`}
        >
          <line x1={0} y1={40} x2={300} y2={40} stroke="#cfc9bd" />
          <polyline points={curve} fill="none" stroke="#6c42ef" strokeWidth={2} />
          <circle
            cx={(pos / (positions - 1)) * 300}
            cy={40 - code[a] * 34}
            r={4.5}
            fill="#e5484d"
            style={{ transition: "cx 0.25s, cy 0.25s" }}
          />
        </svg>
        <p className="num" style={{ fontSize: 13 }}>
          {a % 2 === 0 ? "sin" : "cos"}(pos / 10000<sup>{`${2 * Math.floor(a / 2)}/${dModel}`}</sup>
          ) · wavelength ≈ {wavelength} positions
        </p>
        <p style={{ fontSize: 14 }}>
          Low dimensions oscillate fast (they separate neighbouring positions). High dimensions
          oscillate slowly (they tell far apart positions apart). Together each position gets a
          unique code, like the digits of a clock where the second hand, minute hand and hour hand
          all move at different speeds.
        </p>
        <p style={{ fontSize: 14, marginBottom: 0 }}>
          Position {pos} starts with{" "}
          <span className="mono">
            [
            {code
              .slice(0, 4)
              .map((x) => fmt(x))
              .join(", ")}
            , …]
          </span>
        </p>
      </div>
    </div>
  );
}
