"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { FEATURES, SENTENCE, VOCAB, decode, forward, layerNorm } from "./math";
import { fmt, ProbBar, VecBars, vecText } from "./viz";

const STAGES = [
  "Tokenise",
  "Embed",
  "Add position",
  "Self-attention",
  "Residual + FFN",
  "Take last vector",
  "Score every word",
  "Softmax + sample",
] as const;

const IDS: Record<string, number> = { the: 464, cat: 3797, sat: 3332, on: 319 };
const PALETTE = [
  "#6c42ef",
  "#0f9f6e",
  "#e08a00",
  "#00a3b4",
  "#e5484d",
  "#9b7dff",
  "#7a7488",
  "#c8ff3d",
  "#17151d",
];

export function NextWord() {
  const f = useMemo(() => forward(), []);
  const [stage, setStage] = useState(0);
  const [play, setPlay] = useState(false);
  const [temp, setTemp] = useState(1);
  const [topK, setTopK] = useState(9);
  const [topP, setTopP] = useState(1);
  const [chosen, setChosen] = useState<string | null>(null);
  const [pin, setPin] = useState(0);
  const timer = useRef<number | null>(null);
  const rnd = useRef(Math.random);

  useEffect(() => {
    if (!play) return;
    const id = setInterval(
      () => setStage((s) => (s + 1 >= STAGES.length ? (setPlay(false), s) : s + 1)),
      3000,
    );
    return () => clearInterval(id);
  }, [play]);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );

  const cands = useMemo(() => decode(f.logits, temp, topK, topP), [f, temp, topK, topP]);
  const sorted = useMemo(() => [...cands].sort((a, b) => b.p - a.p), [cands]);
  const kept = sorted.filter((c) => c.kept);

  const draw = (greedy: boolean) => {
    const r = greedy ? 0 : rnd.current();
    let acc = 0;
    let pick = kept[0];
    for (const c of kept) {
      acc += c.pFinal;
      if (r < acc) {
        pick = c;
        break;
      }
    }
    // the pin travels to the middle of the chosen segment
    let start = 0;
    for (const c of kept) {
      if (c.word === pick.word) break;
      start += c.pFinal;
    }
    setChosen(null);
    setPin(greedy ? kept[0].pFinal / 2 : start + pick.pFinal / 2);
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setChosen(pick.word), 1150);
  };

  const last = f.tokens.length - 1;
  const wLast = f.weights[last];
  const hs = f.out[last];
  const afterAttn = layerNorm(f.res1[last]);

  return (
    <div className="sl-card">
      <div className="sl-row" style={{ justifyContent: "space-between", marginBottom: 12 }}>
        <div className="tf-rail" role="tablist" aria-label="Pipeline stages">
          {STAGES.map((s, i) => (
            <button
              key={s}
              type="button"
              role="tab"
              aria-current={stage === i}
              className={i < stage ? "done" : ""}
              onClick={() => {
                setPlay(false);
                setStage(i);
                setChosen(null);
              }}
            >
              {i + 1} · {s}
            </button>
          ))}
        </div>
        <div className="sl-row">
          <button
            type="button"
            className="sl-btn"
            disabled={stage === 0}
            onClick={() => {
              setPlay(false);
              setStage((s) => Math.max(0, s - 1));
            }}
          >
            Back
          </button>
          <button
            type="button"
            className="sl-btn primary"
            disabled={stage === STAGES.length - 1}
            onClick={() => {
              setPlay(false);
              setStage((s) => Math.min(STAGES.length - 1, s + 1));
            }}
          >
            Next
          </button>
          <button
            type="button"
            className="sl-btn"
            aria-pressed={play}
            onClick={() => {
              if (!play && stage === STAGES.length - 1) setStage(0);
              setPlay((p) => !p);
            }}
          >
            {play ? "Stop" : "Auto-play"}
          </button>
        </div>
      </div>

      <p className="tf-out" aria-label="The sentence so far">
        {SENTENCE.join(" ")} <em>{chosen ?? "?"}</em>
      </p>

      <div className="tf-stage" key={stage} aria-live="polite">
        {stage === 0 && (
          <>
            <p>
              <b>Words become numbers.</b> A tokeniser (usually byte-pair encoding) splits the text
              into pieces and looks each up in a fixed vocabulary of about 50,000 to 200,000
              entries. The model never sees letters, only these ids.
            </p>
            <div className="tf-toks">
              {SENTENCE.map((t, i) => (
                <span key={i} className="tf-tok" style={{ cursor: "default" }}>
                  {t}
                  <small>id {IDS[t]}</small>
                </span>
              ))}
            </div>
            <p className="num">
              Input: “the cat sat on the” → [{SENTENCE.map((t) => IDS[t]).join(", ")}]. Goal: the id
              of the next token.
            </p>
          </>
        )}
        {stage === 1 && (
          <>
            <p>
              <b>Each id selects a learned vector.</b> This table lookup is the embedding. Words
              with related meaning get nearby vectors.
            </p>
            <div className="sl-grid sl-g3">
              {SENTENCE.map((t, i) => (
                <div key={i}>
                  <b>{t}</b>
                  <VecBars vec={f.emb[i]} labels={FEATURES} max={1.5} />
                </div>
              ))}
            </div>
          </>
        )}
        {stage === 2 && (
          <>
            <p>
              <b>Position is added.</b> Attention itself ignores order, so a sinusoidal code for
              each slot is added to the embedding. Both “the” tokens now differ.
            </p>
            <div className="sl-scroll">
              <table className="tf-table-tight">
                <thead>
                  <tr>
                    <th>pos</th>
                    <th>token</th>
                    <th>embedding</th>
                    <th>+ position code</th>
                    <th>= input to layer 1</th>
                  </tr>
                </thead>
                <tbody>
                  {SENTENCE.map((t, i) => (
                    <tr key={i}>
                      <td>{i}</td>
                      <td className="k">{t}</td>
                      <td className="mono">{vecText(f.emb[i], 2)}</td>
                      <td className="mono">{vecText(f.pe[i], 2)}</td>
                      <td className="mono">
                        <b>{vecText(f.x[i], 2)}</b>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {stage === 3 && (
          <>
            <p>
              <b>The last word “the” asks: who matters for what comes next?</b> Its query is
              compared with every key. With the causal mask it can only see itself and the words
              before it.
            </p>
            {SENTENCE.map((t, j) => (
              <div
                key={j}
                className="tf-vrow"
                style={{ gridTemplateColumns: "64px minmax(0,1fr) 170px" }}
              >
                <span>
                  {t} ({j})
                </span>
                <ProbBar p={wLast[j]} />
                <b className="num">
                  {(wLast[j] * 100).toFixed(0)}% · score {fmt(f.scores[last][j])}
                </b>
              </div>
            ))}
            <p style={{ fontSize: 14 }}>
              The mix of values is the context the model gathered: mostly “on” (a surface word is
              coming) and “sat” (something sits on it).
            </p>
            <VecBars vec={f.headOut[last]} labels={FEATURES} max={1.5} />
          </>
        )}
        {stage === 4 && (
          <>
            <p>
              <b>Add the shortcut, normalise, then think per word.</b> The attention result is added
              back to the original vector (residual) and normalised. The feed-forward network then
              rewrites the features. Here it learns to switch off “function word” and boost
              “surface”.
            </p>
            <div className="sl-grid sl-g2">
              <div>
                <h4 style={{ margin: "0 0 8px" }}>After attention + norm</h4>
                <VecBars vec={afterAttn} labels={FEATURES} max={2} />
              </div>
              <div>
                <h4 style={{ margin: "0 0 8px" }}>After FFN + norm (layer output)</h4>
                <VecBars vec={hs} labels={FEATURES} max={2} />
              </div>
            </div>
            <p style={{ fontSize: 14, marginBottom: 0 }}>
              A real model repeats attention and FFN dozens of times, so the final vector summarises
              the whole context.
            </p>
          </>
        )}
        {stage === 5 && (
          <>
            <p>
              <b>Only the last position matters for prediction.</b> Every position produced a
              vector, but to predict the word after “the” we keep the vector at the last slot.
              During training all positions are used at once, each predicting its own next word.
            </p>
            <VecBars vec={hs} labels={FEATURES} max={2} />
            <p className="tf-formula sl-mt">h = {vecText(hs, 2)}</p>
          </>
        )}
        {stage === 6 && (
          <>
            <p>
              <b>Unembedding: dot product with every word.</b> The vector h is compared with each
              vocabulary word&apos;s vector (often the same matrix as the input embeddings). A
              bigger dot product means a better fit. These raw scores are logits.
            </p>
            <div className="sl-scroll">
              <table className="tf-table-tight">
                <thead>
                  <tr>
                    <th>word</th>
                    <th>word vector</th>
                    <th>logit = h·e</th>
                  </tr>
                </thead>
                <tbody>
                  {[...VOCAB.map((w, i) => ({ w, l: f.logits[i] }))]
                    .sort((a, b) => b.l - a.l)
                    .map(({ w, l }) => (
                      <tr key={w.word}>
                        <td className="k">{w.word}</td>
                        <td className="mono">{vecText(w.e, 2)}</td>
                        <td className="num">
                          <b>{fmt(l)}</b>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
            <p style={{ fontSize: 13 }}>
              Logits are not probabilities yet: they can be negative and do not sum to 1.
            </p>
          </>
        )}
        {stage === 7 && (
          <>
            <p>
              <b>Softmax turns logits into probabilities, then one word is chosen.</b> Temperature,
              top-k and top-p reshape the distribution before sampling.
            </p>
            <div className="sl-grid sl-g2">
              <div className="sl-ctl">
                <div>
                  <label htmlFor="nw-t">
                    Temperature<span className="v">{temp.toFixed(2)}</span>
                  </label>
                  <input
                    id="nw-t"
                    type="range"
                    min={0.1}
                    max={2}
                    step={0.05}
                    value={temp}
                    onChange={(e) => {
                      setTemp(+e.target.value);
                      setChosen(null);
                    }}
                  />
                  <small style={{ color: "var(--muted)" }}>
                    Low = confident and repetitive. High = flatter and more surprising.
                  </small>
                </div>
                <div>
                  <label htmlFor="nw-k">
                    Top-k<span className="v">{topK}</span>
                  </label>
                  <input
                    id="nw-k"
                    type="range"
                    min={1}
                    max={9}
                    value={topK}
                    onChange={(e) => {
                      setTopK(+e.target.value);
                      setChosen(null);
                    }}
                  />
                  <small style={{ color: "var(--muted)" }}>
                    Keep only the k most likely words.
                  </small>
                </div>
                <div>
                  <label htmlFor="nw-p">
                    Top-p (nucleus)<span className="v">{topP.toFixed(2)}</span>
                  </label>
                  <input
                    id="nw-p"
                    type="range"
                    min={0.1}
                    max={1}
                    step={0.05}
                    value={topP}
                    onChange={(e) => {
                      setTopP(+e.target.value);
                      setChosen(null);
                    }}
                  />
                  <small style={{ color: "var(--muted)" }}>
                    Keep the smallest set of words whose probabilities reach p.
                  </small>
                </div>
              </div>
              <div>
                {sorted.map((c) => (
                  <div
                    key={c.word}
                    className="tf-vrow"
                    style={{
                      gridTemplateColumns: "50px minmax(0,1fr) 54px",
                      opacity: c.kept ? 1 : 0.38,
                    }}
                  >
                    <span>{c.word}</span>
                    <ProbBar
                      p={c.kept ? c.pFinal : c.p}
                      tone={c.kept ? "var(--purple)" : "var(--sl-line2)"}
                    />
                    <b className="num">{((c.kept ? c.pFinal : c.p) * 100).toFixed(1)}%</b>
                  </div>
                ))}
                <p style={{ fontSize: 12.5, color: "var(--muted)", margin: "8px 0 0" }}>
                  Grey words were cut by top-k or top-p. The rest are renormalised to 100%.
                </p>
              </div>
            </div>
            <h4 style={{ margin: "16px 0 8px" }}>Draw one word</h4>
            <div className="tf-wheel" aria-hidden="true">
              {kept.map((c) => (
                <i
                  key={c.word}
                  style={{
                    width: `${c.pFinal * 100}%`,
                    background: PALETTE[VOCAB.findIndex((v) => v.word === c.word) % PALETTE.length],
                    opacity: 0.85,
                  }}
                  title={`${c.word} ${(c.pFinal * 100).toFixed(1)}%`}
                />
              ))}
              <span className="tf-pin" style={{ left: `${pin * 100}%` }} />
            </div>
            <div className="sl-row sl-mt">
              <button type="button" className="sl-btn primary" onClick={() => draw(false)}>
                Sample a word
              </button>
              <button type="button" className="sl-btn" onClick={() => draw(true)}>
                Greedy (always the top word)
              </button>
              {chosen && (
                <span className="num">
                  Chosen: <b>{chosen}</b>. That token is appended and the whole loop runs again for
                  the next word.
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
