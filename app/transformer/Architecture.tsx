"use client";

import { useEffect, useState } from "react";

type Kind = "io" | "attn" | "ffn" | "norm";
interface Block {
  id: string;
  title: string;
  sub?: string;
  kind: Kind;
  detail: string;
}

const ENC: Block[] = [
  {
    id: "e-in",
    title: "Input embedding + position",
    sub: "tokens → vectors",
    kind: "io",
    detail:
      "Token ids become learned vectors of size d_model, then the positional code is added so word order is known. The paper also multiplies embeddings by √d_model.",
  },
  {
    id: "e-attn",
    title: "Multi-head self-attention",
    sub: "every token reads every token",
    kind: "attn",
    detail:
      "Each token builds a query, key and value, scores all keys, and mixes the values by the weights. h heads do this in parallel on slices of the vector and their results are concatenated and projected.",
  },
  {
    id: "e-n1",
    title: "Add & Norm",
    kind: "norm",
    detail:
      "Residual connection: output = LayerNorm(x + sublayer(x)). The shortcut lets gradients flow through deep stacks and lets each layer learn only a correction.",
  },
  {
    id: "e-ffn",
    title: "Feed-forward network",
    sub: "two linear layers + ReLU/GELU",
    kind: "ffn",
    detail:
      "The same small MLP is applied to every position on its own: d_model → 4·d_model → d_model. Attention moves information between tokens, the FFN transforms it, and most of the model's parameters live here.",
  },
  {
    id: "e-n2",
    title: "Add & Norm",
    kind: "norm",
    detail:
      "A second residual connection and normalisation closes the layer. The whole layer is repeated N times (6 in the paper) with different weights each time.",
  },
];
const DEC: Block[] = [
  {
    id: "d-in",
    title: "Output embedding + position",
    sub: "shifted right",
    kind: "io",
    detail:
      "The words produced so far, shifted right by one, are embedded and given positions. At the first step the input is just a start token.",
  },
  {
    id: "d-attn",
    title: "Masked multi-head self-attention",
    sub: "cannot see the future",
    kind: "attn",
    detail:
      "Same as encoder self-attention but with the causal mask, so position i only attends to positions up to i. This is what makes generation word by word possible.",
  },
  {
    id: "d-n1",
    title: "Add & Norm",
    kind: "norm",
    detail: "Residual connection plus layer normalisation after masked self-attention.",
  },
  {
    id: "d-cross",
    title: "Cross-attention",
    sub: "queries from decoder, keys and values from encoder",
    kind: "attn",
    detail:
      "The decoder asks questions (queries) of the encoder's output (keys and values). This is how a translation model looks at the source sentence while writing the target. Decoder-only models such as GPT drop this block.",
  },
  {
    id: "d-n2",
    title: "Add & Norm",
    kind: "norm",
    detail: "Residual connection plus layer normalisation after cross-attention.",
  },
  {
    id: "d-ffn",
    title: "Feed-forward network",
    sub: "per-position MLP",
    kind: "ffn",
    detail: "The position-wise MLP, identical in shape to the encoder's.",
  },
  {
    id: "d-n3",
    title: "Add & Norm",
    kind: "norm",
    detail: "Final residual connection and normalisation of the decoder layer, repeated N times.",
  },
];
const HEAD: Block[] = [
  {
    id: "h-lin",
    title: "Linear (unembedding)",
    sub: "d_model → vocabulary size",
    kind: "io",
    detail:
      "The last position's vector is dotted with every word's vector (often the same matrix as the input embeddings, tied) to produce one score, a logit, per vocabulary word.",
  },
  {
    id: "h-soft",
    title: "Softmax → next-word probabilities",
    kind: "io",
    detail:
      "Logits become probabilities that sum to 1. Then a decoding rule (greedy, temperature, top-k, top-p) picks the word, which is fed back in for the next step.",
  },
];

const DECODER_ONLY: Block[] = DEC.filter((b) => b.id !== "d-cross" && b.id !== "d-n2").map((b) =>
  b.id === "d-in"
    ? { ...b, title: "Token embedding + position", sub: "the prompt so far" }
    : b.id === "d-attn"
      ? { ...b, sub: "causal mask" }
      : b,
);

const FLOW_FULL = [
  "e-in",
  "e-attn",
  "e-n1",
  "e-ffn",
  "e-n2",
  "d-in",
  "d-attn",
  "d-n1",
  "d-cross",
  "d-n2",
  "d-ffn",
  "d-n3",
  "h-lin",
  "h-soft",
];
const FLOW_GPT = ["d-in", "d-attn", "d-n1", "d-ffn", "d-n3", "h-lin", "h-soft"];

function Column({
  title,
  blocks,
  nx,
  live,
  sel,
  onPick,
}: {
  title: string;
  blocks: Block[];
  nx?: string;
  live: string;
  sel: string;
  onPick: (id: string) => void;
}) {
  const [first, ...rest] = blocks;
  return (
    <div className="tf-col">
      <h4>{title}</h4>
      <div className="tf-box io" style={{ order: 0, cursor: "default" }}>
        Encoder output
        <small>sent to every decoder layer as keys and values</small>
      </div>
      <div className="tf-arrow" style={{ order: 0 }}>
        ↑
      </div>
      {/* data flows upward, so the diagram lists blocks bottom-up */}
      <div className="tf-stack" style={{ order: 1 }}>
        {nx && <span className="nx">{nx}</span>}
        {[...rest].reverse().map((b) => (
          <Box key={b.id} b={b} live={live} sel={sel} onPick={onPick} />
        ))}
      </div>
      <div className="tf-arrow" style={{ order: 2 }}>
        ↑
      </div>
      <div style={{ order: 3 }}>
        <Box b={first} live={live} sel={sel} onPick={onPick} />
      </div>
    </div>
  );
}

function Box({
  b,
  live,
  sel,
  onPick,
}: {
  b: Block;
  live: string;
  sel: string;
  onPick: (id: string) => void;
}) {
  return (
    <button
      type="button"
      className={`tf-box ${b.kind}${live === b.id ? " live" : ""}${sel === b.id ? " sel" : ""}`}
      onClick={() => onPick(b.id)}
    >
      {b.title}
      {b.sub && <small>{b.sub}</small>}
    </button>
  );
}

export function Architecture() {
  const [mode, setMode] = useState<"full" | "gpt">("full");
  const [sel, setSel] = useState("e-attn");
  const [play, setPlay] = useState(true);
  const [step, setStep] = useState(0);
  const flow = mode === "full" ? FLOW_FULL : FLOW_GPT;
  const live = play ? flow[step % flow.length] : "";

  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => setStep((s) => s + 1), 1100);
    return () => clearInterval(id);
  }, [play]);

  const all = mode === "full" ? [...ENC, ...DEC, ...HEAD] : [...DECODER_ONLY, ...HEAD];
  const current = all.find((b) => b.id === (live || sel)) ?? ENC[1];
  const pick = (id: string) => {
    setPlay(false);
    setSel(id);
  };
  const decBlocks = mode === "full" ? DEC : DECODER_ONLY;

  return (
    <div className="sl-card">
      <div className="sl-row" style={{ justifyContent: "space-between", marginBottom: 14 }}>
        <div className="sl-row">
          <button
            type="button"
            className="sl-btn"
            aria-pressed={mode === "full"}
            onClick={() => {
              setMode("full");
              setStep(0);
              setSel("e-attn");
            }}
          >
            Original (encoder + decoder)
          </button>
          <button
            type="button"
            className="sl-btn"
            aria-pressed={mode === "gpt"}
            onClick={() => {
              setMode("gpt");
              setStep(0);
              setSel("d-attn");
            }}
          >
            GPT style (decoder only)
          </button>
        </div>
        <button
          type="button"
          className="sl-btn"
          aria-pressed={play}
          onClick={() => setPlay((p) => !p)}
        >
          {play ? "Pause data flow" : "Play data flow"}
        </button>
      </div>
      <div className={`tf-arch${mode === "gpt" ? " solo" : ""}`}>
        {mode === "full" && (
          <Column
            title="Encoder · reads the source"
            blocks={ENC}
            nx="N× (6)"
            live={live}
            sel={sel}
            onPick={pick}
          />
        )}
        <div className="tf-col">
          <h4>
            {mode === "full"
              ? "Decoder · writes the output"
              : "Decoder-only · reads the prompt, writes the next word"}
          </h4>
          <div style={{ display: "grid", gap: 8 }}>
            <Box b={HEAD[1]} live={live} sel={sel} onPick={pick} />
            <div className="tf-arrow">↑</div>
            <Box b={HEAD[0]} live={live} sel={sel} onPick={pick} />
            <div className="tf-arrow">↑</div>
            <div className="tf-stack">
              <span className="nx">{mode === "full" ? "N× (6)" : "N× (12 to 96+)"}</span>
              {[...decBlocks.slice(1)].reverse().map((b) => (
                <Box key={b.id} b={b} live={live} sel={sel} onPick={pick} />
              ))}
            </div>
            <div className="tf-arrow">↑</div>
            <Box b={decBlocks[0]} live={live} sel={sel} onPick={pick} />
          </div>
          {mode === "full" && (
            <p
              style={{
                fontSize: 12.5,
                color: "var(--muted)",
                margin: "8px 0 0",
                textAlign: "center",
              }}
            >
              Cross-attention takes keys and values from the encoder output.
            </p>
          )}
        </div>
      </div>
      <div className="sl-callout tf-detail" aria-live="polite">
        <h3>{current.title}</h3>
        <p>{current.detail}</p>
      </div>
    </div>
  );
}
