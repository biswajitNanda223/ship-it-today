"use client";

import { useMemo, useState } from "react";
import { practiceModules, questions } from "./data/practice";
import { useT } from "./i18n";
import { setPrefs, usePrefs } from "./store";

export function Practice() {
  const t = useT();
  const { answers } = usePrefs();
  const [topic, setTopic] = useState("all");
  const [idx, setIdx] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);

  const list = useMemo(() => questions.filter((q) => topic === "all" || q.module === topic), [topic]);
  const q = list[Math.min(idx, list.length - 1)];
  const answered = list.filter((x) => answers[x.id] !== undefined);
  const correct = list.filter((x) => answers[x.id] === x.answer).length;
  const revealed = picked !== null;

  const choose = (n: number) => {
    if (revealed) return;
    setPicked(n);
    setPrefs((p) => ({ answers: { ...p.answers, [q.id]: n } }));
  };
  const next = () => {
    setPicked(null);
    setIdx((i) => (i + 1 < list.length ? i + 1 : 0));
  };
  const reset = () => {
    setPrefs((p) => {
      const rest = { ...p.answers };
      for (const x of list) delete rest[x.id];
      return { answers: rest };
    });
    setPicked(null);
    setIdx(0);
  };

  return (
    <div className="lab-lesson">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <span>{t("practice")}</span>
        </div>
        <div className="lab-title-row">
          <h1>
            Test what <em>stuck.</em>
          </h1>
          <div className="lab-chips">
            <span className="lab-chip purple">
              {t("score")} {correct}/{list.length}
            </span>
            <span className="lab-chip">{answered.length} answered</span>
          </div>
        </div>
        <p className="lab-lede">{questions.length} questions across every module. Answers are saved in your browser.</p>
      </header>

      <div className="lab-filter" role="group">
        {["all", ...practiceModules].map((m) => (
          <button key={m} type="button" className={topic === m ? "on" : ""} onClick={() => { setTopic(m); setIdx(0); setPicked(null); }}>
            {m === "all" ? t("allTopics") : m}
          </button>
        ))}
      </div>

      {q && (
        <div className="lab-card lab-quiz" key={q.id}>
          <div className="lab-narr-head">
            <span className="lab-kicker">
              {q.module} · {Math.min(idx, list.length - 1) + 1} / {list.length}
            </span>
            <span className="lab-pill">{q.lesson}</span>
          </div>
          <h2>{q.q}</h2>
          <ul className="lab-options" role="radiogroup" aria-label={q.q}>
            {q.options.map((o, i) => {
              const state = revealed ? (i === q.answer ? "right" : i === picked ? "wrong" : "") : "";
              return (
                <li key={o}>
                  <button type="button" role="radio" aria-checked={picked === i} disabled={revealed} className={state} onClick={() => choose(i)}>
                    <span>{String.fromCharCode(65 + i)}</span>
                    {o}
                  </button>
                </li>
              );
            })}
          </ul>
          {revealed && (
            <div className={`lab-callout ${picked === q.answer ? "tip" : "warn"} lab-enter`}>
              <b>{picked === q.answer ? t("correct") : t("notQuite")}</b>
              <span>{q.why}</span>
            </div>
          )}
          <div className="lab-narr-nav">
            <button type="button" className="lab-btn" onClick={reset}>
              {t("reset")}
            </button>
            <button type="button" className="lab-btn primary" disabled={!revealed} onClick={next}>
              {t("nextQuestion")} →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
