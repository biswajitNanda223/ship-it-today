"use client";

import { useEffect, useMemo, useState } from "react";
import { D_MODEL, FEATURES, dot, forward, softmax, SENTENCE, type Vec } from "./math";
import { fmt, ProbBar, VecBars, vecText } from "./viz";

const STEPS = [
  [
    "1 · Project",
    "Each token's vector is multiplied by three learned matrices to make a query (what I look for), a key (what I offer) and a value (what I hand over).",
  ],
  [
    "2 · Score",
    "Score every key against the query with a dot product: q·k. A big score means this key matches what the query wants.",
  ],
  [
    "3 · Scale",
    "Divide by √d_k. Without it the scores grow with the vector size and softmax saturates.",
  ],
  [
    "4 · Mask",
    "In a next-word model a token may not look at the future. Scores for later tokens become −∞.",
  ],
  [
    "5 · Softmax",
    "Turn the scores into weights that are positive and sum to 1. These are the attention weights.",
  ],
  [
    "6 · Mix values",
    "Add up the value vectors, each multiplied by its weight. The result replaces the token's old vector with a context-aware one.",
  ],
] as const;

export function AttentionLab() {
  const [causal, setCausal] = useState(true);
  const [qi, setQi] = useState(4);
  const [step, setStep] = useState(5);
  const [play, setPlay] = useState(false);
  const f = useMemo(() => forward(SENTENCE, causal), [causal]);
  const n = SENTENCE.length;

  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => setStep((s) => (s + 1) % STEPS.length), 2600);
    return () => clearInterval(id);
  }, [play]);

  const w = f.weights[qi];
  const out: Vec = useMemo(() => {
    const o = [0, 0, 0, 0];
    f.v.forEach((vj, j) => vj.forEach((x, d) => (o[d] += w[j] * x)));
    return o;
  }, [f, w]);
  const dK = Math.sqrt(D_MODEL);
  const cols = {
    score: step >= 1,
    scale: step >= 2,
    mask: step >= 3,
    soft: step >= 4,
    mix: step >= 5,
  };

  return (
    <div className="sl-card">
      <div className="sl-row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <div className="tf-steps" role="group" aria-label="Attention steps">
          {STEPS.map(([t], i) => (
            <button
              key={t}
              type="button"
              className="sl-btn"
              aria-pressed={step === i}
              onClick={() => {
                setPlay(false);
                setStep(i);
              }}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="sl-row">
          <button
            type="button"
            className="sl-btn"
            aria-pressed={play}
            onClick={() => setPlay((p) => !p)}
          >
            {play ? "Stop" : "Auto-play"}
          </button>
          <button
            type="button"
            className="sl-btn"
            aria-pressed={causal}
            onClick={() => setCausal((c) => !c)}
          >
            Causal mask: {causal ? "on" : "off"}
          </button>
        </div>
      </div>
      <p aria-live="polite" style={{ margin: "0 0 14px", fontSize: 15 }}>
        <b>{STEPS[step][0]}.</b> {STEPS[step][1]}
      </p>

      <p style={{ margin: "0 0 6px", fontSize: 13, color: "var(--muted)" }}>
        Pick the token that is asking (the query):
      </p>
      <div className="tf-tokrow" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {SENTENCE.map((t, i) => (
          <button
            key={i}
            type="button"
            className={`tf-tok${causal && i > qi ? " future" : ""}`}
            aria-pressed={qi === i}
            onClick={() => setQi(i)}
          >
            {t}
            <small>pos {i}</small>
          </button>
        ))}
      </div>
      <svg
        className="tf-arcs"
        viewBox={`0 0 ${n * 100} 120`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {SENTENCE.map((_, j) => {
          const x1 = qi * 100 + 50;
          const x2 = j * 100 + 50;
          const weight = cols.soft ? w[j] : cols.mask && causal && j > qi ? 0 : 0.04;
          if (j === qi)
            return (
              <circle
                key={j}
                cx={x1}
                cy={6}
                r={4 + weight * 20}
                fill="var(--purple)"
                fillOpacity={0.15 + weight * 0.7}
                style={{ transition: "all .5s" }}
              />
            );
          const mid = (x1 + x2) / 2;
          const h = Math.min(96, 16 + Math.abs(x2 - x1) * 0.16);
          return (
            <path
              key={j}
              d={`M ${x1} 4 Q ${mid} ${h * 1.9 + 4} ${x2} 4`}
              strokeWidth={1 + weight * 14}
              strokeOpacity={0.12 + weight * 0.88}
              vectorEffect="non-scaling-stroke"
            />
          );
        })}
      </svg>

      <div className="sl-scroll">
        <table className="tf-table-tight">
          <thead>
            <tr>
              <th>key token</th>
              <th className="kk">key k</th>
              <th className="vk">value v</th>
              {cols.score && <th>q·k</th>}
              {cols.scale && <th>÷ √{D_MODEL}</th>}
              {cols.mask && <th>masked</th>}
              {cols.soft && <th>weight</th>}
              {cols.mix && <th>w × v</th>}
            </tr>
          </thead>
          <tbody>
            {SENTENCE.map((t, j) => {
              const raw = dot(f.q[qi], f.k[j]);
              const sc = raw / dK;
              const blocked = causal && j > qi;
              return (
                <tr key={j} style={{ opacity: blocked && cols.mask ? 0.5 : 1 }}>
                  <td className="k">
                    {t} <span style={{ color: "var(--muted)" }}>({j})</span>
                  </td>
                  <td className="mono">{vecText(f.k[j], 1)}</td>
                  <td className="mono">{vecText(f.v[j], 1)}</td>
                  {cols.score && <td className="num">{fmt(raw)}</td>}
                  {cols.scale && <td className="num">{fmt(sc)}</td>}
                  {cols.mask && <td className="num">{blocked ? "−∞" : fmt(sc)}</td>}
                  {cols.soft && (
                    <td style={{ minWidth: 130 }}>
                      <div
                        className="tf-vrow"
                        style={{ gridTemplateColumns: "minmax(0,1fr) 44px" }}
                      >
                        <ProbBar p={w[j]} />
                        <b className="num">{(w[j] * 100).toFixed(0)}%</b>
                      </div>
                    </td>
                  )}
                  {cols.mix && (
                    <td className="mono">
                      {vecText(
                        f.v[j].map((x) => x * w[j]),
                        2,
                      )}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mono" style={{ fontSize: 13 }}>
        q for “{SENTENCE[qi]}” = {vecText(f.q[qi], 2)}
      </p>

      {cols.mix && (
        <div className="sl-grid sl-g2 sl-mt">
          <div>
            <h4 style={{ margin: "0 0 8px" }}>Attention output for “{SENTENCE[qi]}” = Σ w·v</h4>
            <VecBars vec={out} labels={FEATURES} max={1.5} />
          </div>
          <div>
            <h4 style={{ margin: "0 0 8px" }}>
              Attention matrix (rows ask, columns are looked at)
            </h4>
            <AttentionMatrix weights={f.weights} sel={qi} onSel={setQi} causal={causal} />
          </div>
        </div>
      )}
    </div>
  );
}

function AttentionMatrix({
  weights,
  sel,
  onSel,
  causal,
}: {
  weights: number[][];
  sel: number;
  onSel: (i: number) => void;
  causal: boolean;
}) {
  const n = weights.length;
  const grid = { gridTemplateColumns: `34px repeat(${n}, minmax(0, 1fr))` };
  return (
    <div className="tf-matrix" role="grid" aria-label="Attention weights">
      <div className="tf-mrow" style={grid}>
        <span className="tf-cell lab" />
        {SENTENCE.map((t, j) => (
          <span key={j} className="tf-cell lab">
            {t}
          </span>
        ))}
      </div>
      {weights.map((row, i) => (
        <div
          key={i}
          className={`tf-mrow${sel === i ? " sel" : ""}`}
          style={grid}
          role="button"
          tabIndex={0}
          aria-label={`Ask as ${SENTENCE[i]}`}
          onClick={() => onSel(i)}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onSel(i)}
        >
          <span className="tf-cell lab">{SENTENCE[i]}</span>
          {row.map((wt, j) => (
            <span
              key={j}
              className={`tf-cell${causal && j > i ? " masked" : ""}`}
              style={{ ["--a" as string]: wt * 0.9 }}
            >
              <span>{causal && j > i ? "" : (wt * 100).toFixed(0)}</span>
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

/* ---------- multi-head ---------- */
const HEADS: { name: string; dims: [number, number]; blurb: string }[] = [
  { name: "Head 1", dims: [0, 1], blurb: "sees the animal and surface features" },
  { name: "Head 2", dims: [2, 3], blurb: "sees the posture and function-word features" },
];

export function MultiHead() {
  const f = useMemo(() => forward(), []);
  const qi = SENTENCE.length - 1;
  const heads = HEADS.map((h) => {
    const [a, b] = h.dims;
    const s = f.k.map((k) => (f.q[qi][a] * k[a] + f.q[qi][b] * k[b]) / Math.sqrt(2));
    return { ...h, w: softmax(s) };
  });
  return (
    <div className="sl-grid sl-g2 sl-mt">
      {heads.map((h) => (
        <div key={h.name} className="sl-card">
          <h3>
            {h.name}{" "}
            <span className="mono" style={{ fontSize: 13, fontWeight: 500 }}>
              dims {h.dims[0]}–{h.dims[1]}
            </span>
          </h3>
          <p style={{ marginTop: 0, fontSize: 13.5 }}>
            {h.blurb}. Query: “{SENTENCE[qi]}”.
          </p>
          {SENTENCE.map((t, j) => (
            <div
              key={j}
              className="tf-vrow"
              style={{ gridTemplateColumns: "58px minmax(0,1fr) 44px" }}
            >
              <span>
                {t} ({j})
              </span>
              <ProbBar p={h.w[j]} tone={h.name === "Head 1" ? "var(--tf-q)" : "var(--tf-v)"} />
              <b className="num">{(h.w[j] * 100).toFixed(0)}%</b>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function MaskDiagram() {
  const n = 5;
  const toks = SENTENCE;
  const grid = { gridTemplateColumns: `34px repeat(${n}, minmax(0, 1fr))` };
  const [mode, setMode] = useState<"causal" | "full">("causal");
  return (
    <div className="sl-card">
      <div className="sl-row" style={{ marginBottom: 10 }}>
        <button
          type="button"
          className="sl-btn"
          aria-pressed={mode === "causal"}
          onClick={() => setMode("causal")}
        >
          Causal (decoder, GPT)
        </button>
        <button
          type="button"
          className="sl-btn"
          aria-pressed={mode === "full"}
          onClick={() => setMode("full")}
        >
          Full (encoder, BERT)
        </button>
      </div>
      <div className="tf-matrix" aria-label="Which tokens may look at which">
        <div className="tf-mrow" style={grid}>
          <span className="tf-cell lab" />
          {toks.map((t, j) => (
            <span key={j} className="tf-cell lab">
              {t}
            </span>
          ))}
        </div>
        {toks.map((t, i) => (
          <div key={i} className="tf-mrow" style={grid}>
            <span className="tf-cell lab">{t}</span>
            {toks.map((_, j) => {
              const ok = mode === "full" || j <= i;
              return (
                <span
                  key={j}
                  className={`tf-cell${ok ? "" : " masked"}`}
                  style={{ ["--a" as string]: ok ? 0.35 : 0 }}
                >
                  <span>{ok ? "✓" : "−∞"}</span>
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <p style={{ marginBottom: 0 }}>
        {mode === "causal"
          ? "While predicting the next word, the model must not see it. Everything above the diagonal is blocked, so row i only reads tokens 0..i. This also lets training score every position in one pass."
          : "An encoder reads the whole sentence at once, so every token sees every other token in both directions. Good for understanding (classification, search), not for generating."}
      </p>
    </div>
  );
}
