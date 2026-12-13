"use client";

import { useMemo, useRef, useState } from "react";
import { dotSpread, similarity, softmax, type Vec } from "./math";
import { fmt, ProbBar } from "./viz";

const R = 5; // plane spans -R..R
const S = 460; // svg size
const px = (x: number) => ((x + R) / (2 * R)) * S;
const py = (y: number) => ((R - y) / (2 * R)) * S;

const PRESETS: { label: string; a: Vec; b: Vec; note: string }[] = [
  {
    label: "Same direction, b twice as long",
    a: [2, 1],
    b: [4, 2],
    note: "Cosine stays at 1. Dot product and distance both react to length.",
  },
  {
    label: "Orthogonal",
    a: [3, 0],
    b: [0, 3],
    note: "Nothing in common: cosine 0 and dot product 0. The distance is still large.",
  },
  {
    label: "Opposite",
    a: [2.5, 1],
    b: [-2.5, -1],
    note: "Cosine −1 and a large negative dot product: the vectors disagree.",
  },
  {
    label: "Close but short vs long",
    a: [1, 1],
    b: [4, 3.6],
    note: "Nearly the same direction (cosine ≈ 1) yet far apart in distance.",
  },
];

export function SimilarityLab() {
  const [a, setA] = useState<Vec>([3, 2]);
  const [b, setB] = useState<Vec>([1.5, 3.2]);
  const [drag, setDrag] = useState<"a" | "b" | null>(null);
  const [note, setNote] = useState("Drag the two arrow heads and watch what each measure does.");
  const svg = useRef<SVGSVGElement>(null);
  const s = useMemo(() => similarity(a, b), [a, b]);

  const move = (e: React.PointerEvent) => {
    if (!drag || !svg.current) return;
    const r = svg.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 * R - R;
    const y = R - ((e.clientY - r.top) / r.height) * 2 * R;
    const c = (v: number) => Math.max(-4.6, Math.min(4.6, Math.round(v * 20) / 20));
    (drag === "a" ? setA : setB)([c(x), c(y)]);
  };

  // projection of b onto a
  const na = s.normA || 1;
  const proj = (s.dot / (na * na)) * 1;
  const pp: Vec = [a[0] * proj, a[1] * proj];
  const angA = Math.atan2(a[1], a[0]);
  const angB = Math.atan2(b[1], b[0]);
  const rad = 34;
  const arcEnd = (t: number) => `${px(0) + Math.cos(t) * rad},${py(0) - Math.sin(t) * rad}`;
  const sweep = ((angB - angA + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;

  return (
    <div className="sl-card">
      <div className="tf-sim">
        <div>
          <svg
            ref={svg}
            viewBox={`0 0 ${S} ${S}`}
            className="tf-plane"
            onPointerMove={move}
            onPointerUp={() => setDrag(null)}
            onPointerLeave={() => setDrag(null)}
            role="img"
            aria-label="Two vectors on a plane. Drag the arrow heads to change them."
          >
            <defs>
              <marker
                id="ar-a"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path d="M0 0L10 5L0 10z" fill="#6c42ef" />
              </marker>
              <marker
                id="ar-b"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="7"
                markerHeight="7"
                orient="auto"
              >
                <path d="M0 0L10 5L0 10z" fill="#e5484d" />
              </marker>
            </defs>
            {Array.from({ length: 11 }, (_, i) => i - 5).map((g) => (
              <g key={g}>
                <line
                  x1={px(g)}
                  y1={0}
                  x2={px(g)}
                  y2={S}
                  stroke={g === 0 ? "#9b94a8" : "#ebe7de"}
                />
                <line
                  x1={0}
                  y1={py(g)}
                  x2={S}
                  y2={py(g)}
                  stroke={g === 0 ? "#9b94a8" : "#ebe7de"}
                />
              </g>
            ))}
            {/* distance and projection helpers */}
            <line
              x1={px(a[0])}
              y1={py(a[1])}
              x2={px(b[0])}
              y2={py(b[1])}
              stroke="#0f9f6e"
              strokeWidth={2}
              strokeDasharray="6 5"
            />
            <line
              x1={px(b[0])}
              y1={py(b[1])}
              x2={px(pp[0])}
              y2={py(pp[1])}
              stroke="#9b94a8"
              strokeDasharray="3 4"
            />
            <line
              x1={px(0)}
              y1={py(0)}
              x2={px(pp[0])}
              y2={py(pp[1])}
              stroke="#e08a00"
              strokeWidth={5}
              strokeOpacity={0.55}
              strokeLinecap="round"
            />
            <path
              d={`M ${arcEnd(angA)} A ${rad} ${rad} 0 ${Math.abs(sweep) > Math.PI ? 1 : 0} ${sweep < 0 ? 1 : 0} ${arcEnd(angA + sweep)}`}
              fill="none"
              stroke="#17151d"
              strokeWidth={1.5}
            />
            <line
              x1={px(0)}
              y1={py(0)}
              x2={px(a[0])}
              y2={py(a[1])}
              stroke="#6c42ef"
              strokeWidth={3.5}
              markerEnd="url(#ar-a)"
            />
            <line
              x1={px(0)}
              y1={py(0)}
              x2={px(b[0])}
              y2={py(b[1])}
              stroke="#e5484d"
              strokeWidth={3.5}
              markerEnd="url(#ar-b)"
            />
            <circle
              className="tf-handle"
              cx={px(a[0])}
              cy={py(a[1])}
              r={16}
              fill="#6c42ef"
              fillOpacity={0.14}
              onPointerDown={(e) => {
                (e.target as Element).setPointerCapture(e.pointerId);
                setDrag("a");
              }}
            />
            <circle
              className="tf-handle"
              cx={px(b[0])}
              cy={py(b[1])}
              r={16}
              fill="#e5484d"
              fillOpacity={0.14}
              onPointerDown={(e) => {
                (e.target as Element).setPointerCapture(e.pointerId);
                setDrag("b");
              }}
            />
            <text x={px(a[0]) + 10} y={py(a[1]) - 10} fontSize={15} fontWeight={700} fill="#6c42ef">
              a
            </text>
            <text x={px(b[0]) + 10} y={py(b[1]) - 10} fontSize={15} fontWeight={700} fill="#e5484d">
              b
            </text>
          </svg>
          <p className="sl-mt" style={{ fontSize: 12.5, color: "var(--muted)", marginBottom: 0 }}>
            <b style={{ color: "#e08a00" }}>Orange</b> = projection of b on a (the dot product is
            its length times |a|). <b style={{ color: "#0f9f6e" }}>Green dashed</b> = distance.{" "}
            <b>Arc</b> = the angle cosine measures.
          </p>
        </div>
        <div>
          <div className="tf-measures">
            <div className="tf-measure hot">
              <h4>Dot product a·b</h4>
              <b>{fmt(s.dot)}</b>
              <small>
                |a|·|b|·cos θ = {fmt(s.normA)} × {fmt(s.normB)} × {fmt(s.cosine)}. Grows with length
                and with alignment.
              </small>
            </div>
            <div className="tf-measure hot">
              <h4>Cosine similarity</h4>
              <b>{fmt(s.cosine)}</b>
              <small>Angle {fmt(s.angleDeg, 1)}°. Only direction counts. Range −1 to 1.</small>
            </div>
            <div className="tf-measure hot">
              <h4>Euclidean distance</h4>
              <b>{fmt(s.euclid)}</b>
              <small>
                Straight line between the tips. 0 means identical, larger means less similar.
              </small>
            </div>
          </div>
          <div className="sl-row sl-mt">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className="sl-btn"
                onClick={() => {
                  setA(p.a);
                  setB(p.b);
                  setNote(p.note);
                }}
              >
                {p.label}
              </button>
            ))}
            <button
              type="button"
              className="sl-btn"
              onClick={() => {
                setB([
                  b[0] * 2 > 4.6 || b[1] * 2 > 4.6 ? b[0] : b[0] * 2,
                  b[0] * 2 > 4.6 || b[1] * 2 > 4.6 ? b[1] : b[1] * 2,
                ]);
                setNote(
                  "Doubling b: the dot product doubles, the distance changes, the cosine does not move.",
                );
              }}
            >
              Double b
            </button>
          </div>
          <div className="sl-callout" aria-live="polite">
            <p>{note}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export function SimilarityTable() {
  return (
    <div className="sl-card sl-scroll sl-mt">
      <table className="tf-table-tight">
        <thead>
          <tr>
            <th></th>
            <th>Dot product</th>
            <th>Cosine similarity</th>
            <th>Euclidean distance</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="k">Formula</td>
            <td className="mono">Σ aᵢbᵢ</td>
            <td className="mono">a·b / (|a||b|)</td>
            <td className="mono">√Σ (aᵢ − bᵢ)²</td>
          </tr>
          <tr>
            <td className="k">Range</td>
            <td>−∞ to +∞</td>
            <td>−1 to +1</td>
            <td>0 to +∞</td>
          </tr>
          <tr>
            <td className="k">Bigger means</td>
            <td>more similar (and longer)</td>
            <td>more similar</td>
            <td>
              <b>less</b> similar
            </td>
          </tr>
          <tr>
            <td className="k">Sees direction</td>
            <td>yes</td>
            <td>yes</td>
            <td>indirectly</td>
          </tr>
          <tr>
            <td className="k">Sees length (magnitude)</td>
            <td>yes</td>
            <td>no, removed</td>
            <td>yes</td>
          </tr>
          <tr>
            <td className="k">Cost</td>
            <td>cheapest, one matrix multiply on a GPU</td>
            <td>dot product plus two norms (free if vectors are pre-normalised)</td>
            <td>a bit more, or derived from the dot product</td>
          </tr>
          <tr>
            <td className="k">Used for</td>
            <td>
              <b>Attention scores</b> (q·k), final word scores (logits)
            </td>
            <td>Semantic search, embedding similarity, RAG retrieval, deduplication</td>
            <td>Clustering (k-means), k-nearest-neighbours, anomaly detection</td>
          </tr>
          <tr>
            <td className="k">Watch out for</td>
            <td>Long vectors dominate</td>
            <td>Ignores how “strong” a vector is</td>
            <td>Suffers in very high dimensions where distances look alike</td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function Identities() {
  return (
    <div className="sl-grid sl-g3 sl-mt">
      <div className="sl-card">
        <h3>1 · Dot product contains the cosine</h3>
        <p className="tf-formula">a·b = |a| |b| cos θ</p>
        <p>
          Divide the dot product by both lengths and you get the cosine. So dot product = cosine ×
          lengths.
        </p>
      </div>
      <div className="sl-card">
        <h3>2 · Distance is built from dot products</h3>
        <p className="tf-formula">|a−b|² = |a|² + |b|² − 2 a·b</p>
        <p>
          So a GPU can get every pairwise distance from one big matrix multiplication plus the
          lengths.
        </p>
      </div>
      <div className="sl-card">
        <h3>3 · All three agree on unit vectors</h3>
        <p className="tf-formula">|a−b|² = 2 − 2 cos θ</p>
        <p>
          If every vector has length 1, ranking by dot product, by cosine, or by smallest distance
          gives the same order. That is why many vector databases normalise first.
        </p>
      </div>
    </div>
  );
}

/* ---------- why divide by sqrt(d_k) ---------- */
const BASE = [1.2, 0.7, 0.1, -0.2, -0.6, -1.1];
export function ScaleDemo() {
  const [dK, setDk] = useState(64);
  const spread = useMemo(() => dotSpread(dK, 1500), [dK]);
  const root = Math.sqrt(dK);
  const raw = BASE.map((z) => z * root); // scores whose spread grows like sqrt(d_k)
  const unscaled = softmax(raw);
  const scaled = softmax(BASE);
  const labels = ["w1", "w2", "w3", "w4", "w5", "w6"];
  return (
    <div className="sl-card sl-mt">
      <label htmlFor="sc-d">
        Key size d_k<span className="v">{dK}</span>
      </label>
      <input
        id="sc-d"
        type="range"
        min={2}
        max={512}
        value={dK}
        onChange={(e) => setDk(+e.target.value)}
      />
      <div className="sl-grid sl-g3 sl-mt">
        <div>
          <h4 style={{ margin: "0 0 8px" }}>Spread of q·k grows</h4>
          <p className="num" style={{ margin: 0 }}>
            std of q·k ≈ <b>{fmt(spread, 1)}</b>, √d_k = <b>{fmt(root, 1)}</b>
          </p>
          <p style={{ fontSize: 13 }}>
            For random vectors with unit variance, the dot product has variance d_k. Longer vectors,
            bigger scores.
          </p>
        </div>
        <div>
          <h4 style={{ margin: "0 0 8px" }}>Without scaling → softmax saturates</h4>
          {unscaled.map((p, i) => (
            <div
              key={i}
              className="tf-vrow"
              style={{ gridTemplateColumns: "26px minmax(0,1fr) 46px" }}
            >
              <span>{labels[i]}</span>
              <ProbBar p={p} tone="var(--sl-bad)" />
              <b className="num">{(p * 100).toFixed(0)}%</b>
            </div>
          ))}
          <p style={{ fontSize: 13 }}>
            One word takes everything and its gradient vanishes, so training stalls.
          </p>
        </div>
        <div>
          <h4 style={{ margin: "0 0 8px" }}>With ÷ √d_k → stays soft</h4>
          {scaled.map((p, i) => (
            <div
              key={i}
              className="tf-vrow"
              style={{ gridTemplateColumns: "26px minmax(0,1fr) 46px" }}
            >
              <span>{labels[i]}</span>
              <ProbBar p={p} tone="var(--sl-ok)" />
              <b className="num">{(p * 100).toFixed(0)}%</b>
            </div>
          ))}
          <p style={{ fontSize: 13 }}>
            The same scores divided by √d_k keep the same shape at any size, so attention can mix
            several words.
          </p>
        </div>
      </div>
    </div>
  );
}
