"use client";

import { useMemo, useState } from "react";
import { FEATURES, SENTENCE, forward, futureShare } from "./math";
import { ProbBar, VecBars } from "./viz";

type Family = "enc" | "dec" | "encdec";

interface Tok {
  t: string;
  mark?: "mask" | "q";
}
interface Arc {
  from: [number, number];
  to: [number, number];
  w: number;
}
interface Layout {
  rows: { label: string; toks: Tok[] }[];
  arcs: Arc[];
  out: string;
}

const dw = forward(SENTENCE, true).weights[4];
const LAYOUTS: Record<Family, Layout> = {
  enc: {
    rows: [
      {
        label: "Encoder",
        toks: [
          { t: "the" },
          { t: "cat" },
          { t: "[MASK]", mark: "mask" },
          { t: "on" },
          { t: "the" },
          { t: "mat" },
        ],
      },
    ],
    arcs: [
      { from: [0, 2], to: [0, 0], w: 0.12 },
      { from: [0, 2], to: [0, 1], w: 0.34 },
      { from: [0, 2], to: [0, 3], w: 0.3 },
      { from: [0, 2], to: [0, 4], w: 0.1 },
      { from: [0, 2], to: [0, 5], w: 0.14 },
    ],
    out: "One contextual vector per token. The vector at [MASK] was built from words on both sides, and a small head turns it into the missing word: “sat”.",
  },
  dec: {
    rows: [
      {
        label: "Decoder",
        toks: [
          { t: "the" },
          { t: "cat" },
          { t: "sat" },
          { t: "on" },
          { t: "the", mark: "q" },
          { t: "?", mark: "mask" },
        ],
      },
    ],
    arcs: [0, 1, 2, 3].map((j) => ({ from: [0, 4], to: [0, j], w: dw[j] * 1.5 })),
    out: "One probability distribution at the last position, built only from words to its left. The best word, “mat”, is appended and the model runs again.",
  },
  encdec: {
    rows: [
      { label: "Encoder", toks: [{ t: "the" }, { t: "cat" }, { t: "sat" }] },
      {
        label: "Decoder",
        toks: [{ t: "le" }, { t: "chat" }, { t: "s’est", mark: "q" }, { t: "?", mark: "mask" }],
      },
    ],
    arcs: [
      { from: [1, 2], to: [0, 0], w: 0.15 },
      { from: [1, 2], to: [0, 1], w: 0.25 },
      { from: [1, 2], to: [0, 2], w: 0.6 },
      { from: [1, 2], to: [1, 0], w: 0.1 },
      { from: [1, 2], to: [1, 1], w: 0.2 },
    ],
    out: "The encoder reads the whole source once. The decoder writes one word at a time, looking left at its own words and across at the source (cross-attention). Next word: “assis”.",
  },
};

const W = 660;
const TW = 84;
const GAP = 100;
function pos(layout: Layout, r: number, i: number) {
  const n = layout.rows[r].toks.length;
  const x = W / 2 + (i - (n - 1) / 2) * GAP;
  const two = layout.rows.length === 2;
  const y = two ? (r === 0 ? 40 : 200) : 150;
  return { x, y };
}

function FamilyDiagram({ fam }: { fam: Family }) {
  const L = LAYOUTS[fam];
  const two = L.rows.length === 2;
  const H = two ? 260 : 230;
  return (
    <svg
      key={fam}
      viewBox={`0 0 ${W} ${H}`}
      className="tf-fam-svg"
      role="img"
      aria-label={`Which tokens look at which in an ${fam === "enc" ? "encoder-only" : fam === "dec" ? "decoder-only" : "encoder-decoder"} model`}
    >
      {L.arcs.map((a, k) => {
        const p = pos(L, a.from[0], a.from[1]);
        const q = pos(L, a.to[0], a.to[1]);
        const same = a.from[0] === a.to[0];
        const up = same && !(two && a.from[0] === 1);
        const y1 = same ? p.y + (up ? -17 : 17) : p.y - 17;
        const y2 = same ? q.y + (up ? -17 : 17) : q.y + 17;
        const lift = Math.min(90, 26 + Math.abs(p.x - q.x) * 0.26);
        const cy = same ? y1 + (up ? -lift * 1.7 : lift * 1.7) : (y1 + y2) / 2;
        return (
          <path
            key={k}
            className={`tf-arc${same ? "" : " cross"}`}
            d={`M ${p.x} ${y1} Q ${(p.x + q.x) / 2} ${cy} ${q.x} ${y2}`}
            pathLength={1}
            strokeWidth={1.5 + a.w * 9}
            style={{ animationDelay: `${0.08 * k}s`, ["--o" as string]: 0.25 + a.w * 0.75 }}
          />
        );
      })}
      {L.rows.map((row, r) =>
        row.toks.map((tok, i) => {
          const { x, y } = pos(L, r, i);
          return (
            <g key={`${r}-${i}`} className={`tf-ftok${tok.mark ? ` ${tok.mark}` : ""}`}>
              <rect x={x - TW / 2} y={y - 17} width={TW} height={34} rx={9} />
              <text x={x} y={y + 5} textAnchor="middle">
                {tok.t}
              </text>
            </g>
          );
        }),
      )}
      {L.rows.map((row, r) => (
        <text key={row.label} x={6} y={pos(L, r, 0).y + 4} className="tf-rowlabel">
          {two ? row.label : ""}
        </text>
      ))}
    </svg>
  );
}

function MiniMask({
  kind,
  label,
  n = 5,
}: {
  kind: "full" | "causal" | "cross";
  label: string;
  n?: number;
}) {
  return (
    <figure className="tf-mini">
      <div style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {Array.from({ length: n * n }, (_, k) => {
          const i = Math.floor(k / n);
          const j = k % n;
          const on = kind === "causal" ? j <= i : true;
          return <i key={k} className={on ? "on" : ""} />;
        })}
      </div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

const ROWS: { key: Family; name: string; sub: string }[] = [
  { key: "enc", name: "Encoder-only", sub: "BERT, RoBERTa" },
  { key: "dec", name: "Decoder-only", sub: "GPT, Llama" },
  { key: "encdec", name: "Encoder–decoder", sub: "T5, BART" },
];

export function FamiliesLab() {
  const [fam, setFam] = useState<Family>("dec");
  const L = LAYOUTS[fam];
  return (
    <div className="sl-card">
      <div className="tf-seg" role="tablist" aria-label="Model family">
        {ROWS.map((r) => (
          <button
            key={r.key}
            type="button"
            role="tab"
            aria-selected={fam === r.key}
            onClick={() => setFam(r.key)}
          >
            <b>{r.name}</b>
            <small>{r.sub}</small>
          </button>
        ))}
      </div>
      <FamilyDiagram fam={fam} />
      <div className="tf-fam-out" key={fam}>
        <span className="tf-tag">Output</span> {L.out}
      </div>
      <div className="tf-minis">
        {fam === "enc" && <MiniMask kind="full" label="Self-attention: everyone sees everyone" />}
        {fam === "dec" && (
          <MiniMask kind="causal" label="Self-attention: causal, no peeking right" />
        )}
        {fam === "encdec" && (
          <>
            <MiniMask kind="full" label="Encoder self-attention: full" />
            <MiniMask kind="causal" label="Decoder self-attention: causal" />
            <MiniMask kind="cross" label="Cross-attention: decoder rows, encoder columns, full" />
          </>
        )}
      </div>
    </div>
  );
}

/* the same sentence under the two attention rules, with real numbers from the toy model */
export function LeakDemo() {
  const causal = useMemo(() => forward(SENTENCE, true), []);
  const full = useMemo(() => forward(SENTENCE, false), []);
  const share = futureShare(full.weights);
  return (
    <div className="sl-grid sl-g2">
      <div className="sl-card">
        <h3>How much attention goes to words on the right?</h3>
        <p style={{ marginTop: 0, fontSize: 14 }}>
          Same sentence, same weights, only the mask differs. Real numbers from the toy model.
        </p>
        <div
          className="tf-vrow tf-vhead"
          style={{ gridTemplateColumns: "58px minmax(0,1fr) minmax(0,1fr)" }}
        >
          <span />
          <b>Encoder (full)</b>
          <b>Decoder (causal)</b>
        </div>
        {SENTENCE.map((t, i) => (
          <div
            key={i}
            className="tf-vrow"
            style={{ gridTemplateColumns: "58px minmax(0,1fr) minmax(0,1fr)" }}
          >
            <span>
              {t} ({i})
            </span>
            <span className="tf-cellbar">
              <ProbBar p={share[i]} tone="var(--sl-warn)" />
              <b className="num">{(share[i] * 100).toFixed(0)}%</b>
            </span>
            <span className="tf-cellbar">
              <ProbBar p={0} />
              <b className="num">0%</b>
            </span>
          </div>
        ))}
        <p style={{ fontSize: 13, marginBottom: 0 }}>
          In the encoder, early words spend most of their attention on words that come later. A
          decoder is forbidden to do that, because at generation time those words do not exist yet.
        </p>
      </div>
      <div className="sl-card">
        <h3>The word “cat” ends up with a different vector</h3>
        <p style={{ marginTop: 0, fontSize: 14 }}>
          The attention output for “cat” (position 1). The encoder version has absorbed “sat on
          the”. The decoder version only knows “the cat”.
        </p>
        <div className="sl-grid sl-g2">
          <div>
            <h4 style={{ margin: "0 0 8px" }}>Encoder (full)</h4>
            <VecBars vec={full.headOut[1]} labels={FEATURES} max={1} tone="var(--sl-warn)" />
          </div>
          <div>
            <h4 style={{ margin: "0 0 8px" }}>Decoder (causal)</h4>
            <VecBars vec={causal.headOut[1]} labels={FEATURES} max={1} />
          </div>
        </div>
        <p style={{ fontSize: 13, marginBottom: 0 }}>
          This is why an encoder gives richer vectors for understanding a whole text, and why it
          cannot be used to write one word at a time without extra machinery.
        </p>
      </div>
    </div>
  );
}
