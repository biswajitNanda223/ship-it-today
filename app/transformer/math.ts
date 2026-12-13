/* Pure maths for the Transformer lab. No UI, so it can be unit-tested.
   The model is a deliberately tiny, hand-weighted transformer (d_model = 4) so every number can be shown on screen.
   The operations are the real ones; only the weights are chosen by hand instead of learned. */

export type Vec = number[];
export type Mat = number[][];

export const dot = (a: Vec, b: Vec) => a.reduce((s, x, i) => s + x * b[i], 0);
export const norm = (a: Vec) => Math.sqrt(dot(a, a));
export const cosine = (a: Vec, b: Vec) => {
  const d = norm(a) * norm(b);
  return d === 0 ? 0 : dot(a, b) / d;
};
export const euclidean = (a: Vec, b: Vec) =>
  Math.sqrt(a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0));
export const add = (a: Vec, b: Vec) => a.map((x, i) => x + b[i]);
export const scale = (a: Vec, k: number) => a.map((x) => x * k);
export const matVec = (v: Vec, m: Mat): Vec =>
  m[0].map((_, j) => v.reduce((s, x, i) => s + x * m[i][j], 0));
export const matMul = (a: Mat, b: Mat): Mat => a.map((row) => matVec(row, b));
export const transpose = (m: Mat): Mat => m[0].map((_, j) => m.map((r) => r[j]));

export function softmax(xs: Vec, temperature = 1): Vec {
  const t = Math.max(1e-6, temperature);
  const m = Math.max(...xs.filter((x) => Number.isFinite(x)));
  const e = xs.map((x) => (Number.isFinite(x) ? Math.exp((x - m) / t) : 0));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map((x) => x / s);
}

export function layerNorm(x: Vec, eps = 1e-5): Vec {
  const mean = x.reduce((a, b) => a + b, 0) / x.length;
  const v = x.reduce((a, b) => a + (b - mean) ** 2, 0) / x.length;
  return x.map((a) => (a - mean) / Math.sqrt(v + eps));
}

/** Sinusoidal positional encoding from "Attention Is All You Need": sin on even dimensions, cos on odd. */
export function positionalEncoding(pos: number, dModel: number): Vec {
  return Array.from({ length: dModel }, (_, k) => {
    const i = Math.floor(k / 2);
    const angle = pos / Math.pow(10000, (2 * i) / dModel);
    return k % 2 === 0 ? Math.sin(angle) : Math.cos(angle);
  });
}

/* ---------------- similarity ---------------- */
export interface Similarity {
  dot: number;
  cosine: number;
  euclid: number;
  normA: number;
  normB: number;
  angleDeg: number;
}
export function similarity(a: Vec, b: Vec): Similarity {
  const c = cosine(a, b);
  return {
    dot: dot(a, b),
    cosine: c,
    euclid: euclidean(a, b),
    normA: norm(a),
    normB: norm(b),
    angleDeg: (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI,
  };
}

/** Standard deviation of q·k for random unit-variance vectors grows as sqrt(d). This is why the paper divides by sqrt(d_k). */
export function dotSpread(dK: number, trials = 2000, seed = 7): number {
  let s = seed >>> 0;
  const rnd = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
  let sum = 0;
  let sq = 0;
  for (let n = 0; n < trials; n++) {
    let d = 0;
    for (let i = 0; i < dK; i++) d += gauss() * gauss();
    sum += d;
    sq += d * d;
  }
  const mean = sum / trials;
  return Math.sqrt(sq / trials - mean * mean);
}

/* ---------------- the toy model ---------------- */
export const FEATURES = ["animal", "surface", "posture", "function word"] as const;
export const D_MODEL = 4;
export const POS_SCALE = 0.2; // toy note: real models learn embeddings at a scale where position matters

export const TOKEN_EMBED: Record<string, Vec> = {
  the: [0, 0, 0, 1],
  cat: [1, 0, 0.2, 0],
  sat: [0, 0.2, 1, 0],
  on: [0, 0.9, 0, 0.4],
};
export const VOCAB: { word: string; e: Vec }[] = [
  { word: "mat", e: [0, 1, 0.5, 0.1] },
  { word: "floor", e: [0, 0.9, 0.4, 0.1] },
  { word: "sofa", e: [0, 0.8, 0.7, 0.1] },
  { word: "roof", e: [0, 0.8, 0.1, 0.1] },
  { word: "dog", e: [1, 0, 0.1, 0.1] },
  { word: "ran", e: [0, 0, 0.9, 0.1] },
  { word: "and", e: [0, 0.1, 0.1, 0.9] },
  { word: "the", e: [0, 0, 0, 1] },
  { word: "moon", e: [0, 0.2, 0, 0.1] },
];
export const SENTENCE = ["the", "cat", "sat", "on", "the"];

// the "function word" dimension asks for a surface and a posture; keys and values keep content as it is
export const Wq: Mat = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 2.2, 1.4, 0],
];
export const Wk: Mat = [
  [0.3, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 0.8, 0],
  [0, 0, 0, 0.3],
];
export const Wv: Mat = [
  [0.8, 0, 0, 0],
  [0, 1.6, 0, 0],
  [0, 0, 0.6, 0],
  [0, 0, 0, 0.2],
];
export const Wo: Mat = [
  [1, 0, 0, 0],
  [0, 1, 0, 0],
  [0, 0, 1, 0],
  [0, 0, 0, 1],
];
// feed-forward: unit 0 detects "surface + posture", unit 3 detects "function word" and cancels it
export const W1: Mat = [
  [0, 0, 1, 0],
  [1, 0, 0, 0],
  [0.6, 1, 0, 0],
  [0, 0, 0, 1],
];
export const W2: Mat = [
  [0, 1.3, 0.15, 0],
  [0, 0, 0.15, 0],
  [0.2, 0, 0, 0],
  [0, 0, 0, -1.8],
];

export interface Forward {
  tokens: string[];
  emb: Mat;
  pe: Mat;
  x: Mat;
  q: Mat;
  k: Mat;
  v: Mat;
  scores: Mat; // scaled, masked (-Infinity where blocked)
  weights: Mat;
  headOut: Mat;
  res1: Mat;
  norm1: Mat;
  ffnHidden: Mat;
  ffn: Mat;
  res2: Mat;
  out: Mat;
  last: Vec;
  logits: Vec;
}

export function forward(tokens: string[] = SENTENCE, causal = true): Forward {
  const emb = tokens.map((t) => TOKEN_EMBED[t]);
  const pe = tokens.map((_, i) => scale(positionalEncoding(i, D_MODEL), POS_SCALE));
  const x = emb.map((e, i) => add(e, pe[i]));
  const q = matMul(x, Wq);
  const k = matMul(x, Wk);
  const v = matMul(x, Wv);
  const dK = D_MODEL;
  const scores = q.map((qi, i) =>
    k.map((kj, j) => (causal && j > i ? -Infinity : dot(qi, kj) / Math.sqrt(dK))),
  );
  const weights = scores.map((r) => softmax(r));
  const headOut = matMul(
    weights.map((w) => matVec(w, transpose(transpose(v)))),
    Wo,
  );
  const res1 = x.map((xi, i) => add(xi, headOut[i]));
  const norm1 = res1.map((r) => layerNorm(r));
  const ffnHidden = matMul(norm1, W1).map((r) => r.map((a) => Math.max(0, a)));
  const ffn = matMul(ffnHidden, W2);
  const res2 = norm1.map((n, i) => add(n, ffn[i]));
  const out = res2.map((r) => layerNorm(r));
  const last = out[out.length - 1];
  const logits = VOCAB.map((w) => dot(last, w.e) * 2.5);
  return {
    tokens,
    emb,
    pe,
    x,
    q,
    k,
    v,
    scores,
    weights,
    headOut,
    res1,
    norm1,
    ffnHidden,
    ffn,
    res2,
    out,
    last,
    logits,
  };
}

/* ---------------- decoding ---------------- */
export interface Candidate {
  word: string;
  logit: number;
  p: number; // probability after temperature, before truncation
  kept: boolean;
  pFinal: number; // probability after top-k / top-p and renormalising
}
export function decode(logits: Vec, temperature: number, topK: number, topP: number): Candidate[] {
  const probs = softmax(logits, temperature);
  const order = probs.map((p, i) => i).sort((a, b) => probs[b] - probs[a]);
  const kept = new Set<number>();
  let cum = 0;
  order.forEach((idx, rank) => {
    if (rank === 0 || (rank < topK && cum < topP)) kept.add(idx); // the best word is always kept
    cum += probs[idx];
  });
  const total = [...kept].reduce((s, i) => s + probs[i], 0);
  return VOCAB.map((w, i) => ({
    word: w.word,
    logit: logits[i],
    p: probs[i],
    kept: kept.has(i),
    pFinal: kept.has(i) ? probs[i] / total : 0,
  }));
}

/** For each row, the share of attention that goes to tokens to the right (the "future"). 0 under a causal mask. */
export function futureShare(weights: Mat): number[] {
  return weights.map((row, i) => row.slice(i + 1).reduce((a, b) => a + b, 0));
}
