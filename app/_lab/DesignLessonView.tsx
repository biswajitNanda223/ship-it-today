"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon, SpeedControl } from "./Controls";
import { useHotkeys, useInterval } from "./hooks";
import { MetricBar } from "./Metrics";
import { Stage } from "./Stage";
import { useT } from "./i18n";
import { setPrefs, usePrefs } from "./store";
import type { DesignLesson } from "./types";

interface Props {
  lesson: DesignLesson;
  index: number;
  total: number;
  prev?: { href: string; title: string };
  next?: { href: string; title: string };
}

export function DesignLessonView({ lesson, index, total, prev, next }: Props) {
  const { speed, done } = usePrefs();
  const t = useT();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [runs, setRuns] = useState(0);
  const last = lesson.steps.length - 1;
  const s = lesson.steps[step];
  const bodyRef = useRef<HTMLDivElement>(null);

  // restore a shared #step link, and remember where we are
  useEffect(() => {
    const m = /^#s(\d+)$/.exec(window.location.hash);
    if (m) {
      const n = Math.min(Math.max(Number(m[1]) - 1, 0), last);
      const id = requestAnimationFrame(() => setStep(n));
      return () => cancelAnimationFrame(id);
    }
  }, [last]);

  useEffect(() => {
    setPrefs({ last: `design/${lesson.slug}` });
  }, [lesson.slug]);

  useEffect(() => {
    window.history.replaceState(null, "", step === 0 ? window.location.pathname : `#s${step + 1}`);
    bodyRef.current?.scrollTo({ top: 0 });
    if (step === last) setPrefs((p) => (p.done[`design/${lesson.slug}`] ? {} : { done: { ...p.done, [`design/${lesson.slug}`]: true } }));
  }, [step, last, lesson.slug]);

  const go = useCallback(
    (n: number) => {
      setStep(Math.min(Math.max(n, 0), last));
      setRuns((r) => r + 1);
    },
    [last],
  );

  useInterval(
    () => {
      if (step >= last) setPlaying(false);
      else go(step + 1);
    },
    4600 / speed,
    playing,
  );

  useHotkeys({
    ArrowRight: () => go(step + 1),
    ArrowLeft: () => go(step - 1),
    " ": (e) => {
      e.preventDefault();
      setPlaying((p) => !p);
    },
    r: () => {
      go(0);
      setPlaying(true);
    },
  });

  // metrics carry forward from the last step that defined them
  const metrics = useMemo(() => {
    const acc: Record<string, number> = {};
    for (let i = 0; i <= step; i++) Object.assign(acc, lesson.steps[i].metrics);
    return acc;
  }, [lesson.steps, step]);

  const checked = (i: number) => {
    const at = Math.round(((i + 1) / lesson.learn.length) * last);
    return step >= at;
  };

  const isDone = Boolean(done[`design/${lesson.slug}`]);

  return (
    <div className="lab-lesson">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <Link href="/system-design">{t("learn")}</Link>
          <span>/</span>
          <span>{lesson.module}</span>
          <span>/</span>
          <span>
            {index + 1} of {total}
          </span>
        </div>
        <div className="lab-title-row">
          <h1>
            {lesson.title.includes(" ") ? (
              <>
                {lesson.title.split(" ").slice(0, -1).join(" ")} <em>{lesson.title.split(" ").slice(-1)}</em>
              </>
            ) : (
              <>
                {lesson.title}
                <em>.</em>
              </>
            )}
          </h1>
          <div className="lab-chips">
            <span className="lab-chip">{lesson.minutes} min</span>
            <span className="lab-chip">{lesson.level}</span>
            <span className="lab-chip purple">{lesson.steps.length} steps</span>
            {isDone && <span className="lab-chip lime">✓ {t("done")}</span>}
          </div>
        </div>
        <p className="lab-lede">{lesson.blurb}</p>
      </header>

      <div className="lab-workbench">
        <section className="lab-stage-card" aria-label="Diagram">
          <div className="lab-stage-top">
            <MetricBar defs={lesson.metricDefs} values={metrics} />
            <div className="lab-stage-actions">
              <button type="button" className="lab-btn" onClick={() => { go(0); setPlaying(true); }}>
                <Icon name="replay" /> {t("replay")}
              </button>
              <button type="button" className="lab-btn" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
                <Icon name={playing ? "pause" : "play"} /> {playing ? t("pause") : t("play")}
              </button>
            </div>
          </div>
          <div className="lab-stage-body">
            <Stage nodes={lesson.nodes} edges={lesson.edges} active={s.active} dim={s.dim} flows={s.flows} badges={s.badges} runKey={`${step}-${runs}`} speed={speed} />
          </div>
          <div className="lab-timeline" role="tablist" aria-label="Steps">
            <div className="lab-timeline-meta">
              <span>{t("inThisLesson")}</span>
              <SpeedControl />
            </div>
            <ol>
              {lesson.steps.map((st, i) => (
                <li key={st.title}>
                  <button type="button" role="tab" aria-selected={i === step} className={`${i === step ? "on" : ""}${i < step ? " past" : ""}`} onClick={() => go(i)}>
                    <span className="dot">{i < step ? "✓" : i + 1}</span>
                    <span className="lbl">{st.short}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <aside className="lab-side" aria-live="polite">
          <div className="lab-card lab-narrative" ref={bodyRef}>
            <div className="lab-narr-head">
              <span className="lab-kicker">
                {t("stepOf")} {step + 1} / {lesson.steps.length}
              </span>
            </div>
            <div key={step} className="lab-enter">
              <h2>{s.title}</h2>
              {s.body.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.callout && (
                <div className={`lab-callout ${s.callout.kind}`}>
                  <b>{s.callout.kind === "insight" ? t("keyIdea") : s.callout.kind === "tip" ? t("tip") : t("watchOut")}</b>
                  <span>{s.callout.text}</span>
                </div>
              )}
              {s.changes && (
                <ul className="lab-changes">
                  {s.changes.map((c) => (
                    <li key={c} className={c[0] === "+" ? "add" : c[0] === "−" ? "del" : c[0] === "!" ? "warn" : "chg"}>
                      {c}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="lab-narr-nav">
              <button type="button" className="lab-btn" disabled={step === 0} onClick={() => go(step - 1)}>
                <Icon name="back" /> {t("back")}
              </button>
              {step < last ? (
                <button type="button" className="lab-btn primary" onClick={() => go(step + 1)}>
                  {t("next")}: {lesson.steps[step + 1].short} <Icon name="next" />
                </button>
              ) : next ? (
                <Link className="lab-btn primary" href={next.href}>
                  {t("nextLesson")} <Icon name="next" />
                </Link>
              ) : (
                <Link className="lab-btn primary" href="/system-design">
                  {t("finish")} <Icon name="next" />
                </Link>
              )}
            </div>
          </div>

          <div className="lab-card">
            <span className="lab-kicker">{t("youllLearn")}</span>
            <ul className="lab-checks">
              {lesson.learn.map((l, i) => (
                <li key={l} className={checked(i) ? "on" : ""}>
                  <span aria-hidden="true">{checked(i) ? "✓" : ""}</span>
                  {l}
                </li>
              ))}
            </ul>
          </div>

          <div className="lab-pager">
            {prev ? (
              <Link href={prev.href}>
                <small>← Previous</small>
                {prev.title}
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={next.href} className="right">
                <small>Next →</small>
                {next.title}
              </Link>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
