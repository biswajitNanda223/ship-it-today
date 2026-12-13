import assert from "node:assert/strict";
import test from "node:test";
import {
  cosine,
  decode,
  dot,
  dotSpread,
  euclidean,
  forward,
  norm,
  positionalEncoding,
  similarity,
  softmax,
  VOCAB,
} from "../app/transformer/math";

const close = (a: number, b: number, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} vs ${b}`);

test("softmax sums to 1, is shift invariant and temperature sharpens", () => {
  const p = softmax([1, 2, 3]);
  close(
    p.reduce((a, b) => a + b, 0),
    1,
  );
  const q = softmax([101, 102, 103]);
  p.forEach((x, i) => close(x, q[i]));
  assert.ok(softmax([1, 2, 3], 0.3)[2] > p[2]);
  assert.ok(softmax([1, 2, 3], 3)[2] < p[2]);
  assert.equal(softmax([0, -Infinity])[1], 0);
});

test("cosine ignores length, dot product and distance do not", () => {
  const a = [3, 1];
  const b = [2, 2];
  close(cosine(a, b), cosine([6, 2], b));
  assert.ok(dot([6, 2], b) > dot(a, b));
  assert.ok(euclidean([6, 2], b) > euclidean(a, b));
  close(cosine(a, [-3, -1]), -1);
  close(cosine([1, 0], [0, 5]), 0);
});

test("identities that connect the three measures", () => {
  const a = [1.5, -2, 0.5];
  const b = [0.3, 4, -1];
  close(dot(a, b), norm(a) * norm(b) * cosine(a, b));
  close(euclidean(a, b) ** 2, norm(a) ** 2 + norm(b) ** 2 - 2 * dot(a, b));
  const ua = a.map((x) => x / norm(a));
  const ub = b.map((x) => x / norm(b));
  close(euclidean(ua, ub) ** 2, 2 - 2 * cosine(a, b));
  const s = similarity(a, b);
  close(Math.cos((s.angleDeg * Math.PI) / 180), s.cosine);
});

test("positional encoding follows the paper's formula", () => {
  const pe0 = positionalEncoding(0, 8);
  pe0.forEach((x, i) => close(x, i % 2 === 0 ? 0 : 1));
  close(positionalEncoding(1, 4)[0], Math.sin(1));
  close(positionalEncoding(1, 4)[1], Math.cos(1));
  close(positionalEncoding(3, 4)[2], Math.sin(3 / 100));
  // every position gets a different code
  const seen = new Set(
    Array.from({ length: 50 }, (_, p) =>
      positionalEncoding(p, 16)
        .map((x) => x.toFixed(6))
        .join(),
    ),
  );
  assert.equal(seen.size, 50);
});

test("attention rows sum to 1 and the causal mask hides the future", () => {
  const f = forward();
  f.weights.forEach((row, i) => {
    close(
      row.reduce((a, b) => a + b, 0),
      1,
    );
    row.forEach((w, j) => {
      if (j > i) assert.equal(w, 0);
    });
  });
  const open = forward(undefined, false);
  assert.ok(open.weights[0].every((w) => w > 0));
});

test("the toy model predicts a sensible next word and probabilities are valid", () => {
  const f = forward();
  const ranked = VOCAB.map((w, i) => ({ w: w.word, l: f.logits[i] })).sort((a, b) => b.l - a.l);
  assert.equal(ranked[0].w, "mat");
  assert.deepEqual(
    ranked
      .slice(0, 4)
      .map((r) => r.w)
      .sort(),
    ["floor", "mat", "roof", "sofa"],
  );
  close(
    softmax(f.logits).reduce((a, b) => a + b, 0),
    1,
  );
});

test("top-k and top-p truncate and renormalise", () => {
  const f = forward();
  const k2 = decode(f.logits, 1, 2, 1);
  assert.equal(k2.filter((c) => c.kept).length, 2);
  close(
    k2.reduce((s, c) => s + c.pFinal, 0),
    1,
  );
  const p50 = decode(f.logits, 1, 9, 0.5);
  assert.ok(p50.filter((c) => c.kept).length < 9);
  close(
    p50.reduce((s, c) => s + c.pFinal, 0),
    1,
  );
  const cold = decode(f.logits, 0.05, 9, 1);
  assert.ok(Math.max(...cold.map((c) => c.p)) > 0.95);
  assert.equal(
    decode(f.logits, 1, 0, 0).filter((c) => c.kept).length,
    1,
    "always keeps the best word",
  );
});

test("dot products spread as sqrt(d_k)", () => {
  const s4 = dotSpread(4);
  const s64 = dotSpread(64);
  assert.ok(Math.abs(s4 - 2) < 0.2, String(s4));
  assert.ok(Math.abs(s64 - 8) < 0.6, String(s64));
});

test("an encoder sees the future, a decoder does not", async () => {
  const { futureShare } = await import("../app/transformer/math");
  const causal = futureShare(forward(undefined, true).weights);
  const full = futureShare(forward(undefined, false).weights);
  causal.forEach((x) => assert.equal(x, 0));
  assert.equal(full[full.length - 1], 0, "the last token has nothing to its right");
  full.slice(0, -1).forEach((x) => assert.ok(x > 0 && x < 1));
  assert.ok(full[0] > full[3], "earlier tokens have more tokens to their right");
  // the same word gets a different vector when it can see what follows
  const a = forward(undefined, true).headOut[1];
  const b = forward(undefined, false).headOut[1];
  assert.ok(a.some((x, i) => Math.abs(x - b[i]) > 1e-6));
});
