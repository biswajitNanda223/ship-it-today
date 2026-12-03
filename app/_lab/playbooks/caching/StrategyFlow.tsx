"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "../../Controls";
import { useInterval } from "../../hooks";
import { Stage } from "../../Stage";
import { usePrefs } from "../../store";
import type { Item, Strategy } from "./types";

const tagLabel: Record<NonNullable<Item["tag"]>, string> = { new: "new", stale: "stale", dirty: "dirty", gone: "removed", hot: "hit" };

/** An animated, step-by-step view of one strategy: the request path, plus what the cache and database hold at each step. */
export function StrategyFlow({ s }: { s: Strategy }) {
  const { speed } = usePrefs();
  const [sc, setSc] = useState(0);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [visible, setVisible] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  // only animate while on screen: a long page has a dozen of these
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "120px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const scenario = s.scenarios[sc];
  const step = scenario.steps[i];
  const last = scenario.steps.length - 1;

  useInterval(
    () => {
      if (i >= last) setPlaying(false);
      else setI(i + 1);
    },
    3800 / speed,
    playing && visible,
  );

  const pick = (n: number) => {
    setSc(n);
    setI(0);
    setPlaying(false);
  };

  return (
    <div className="pb-flow" ref={ref}>
      <div className="pb-tabs" role="tablist" aria-label={`${s.name} scenarios`}>
        {s.scenarios.map((x, n) => (
          <button key={x.name} type="button" role="tab" aria-selected={n === sc} className={n === sc ? "on" : ""} onClick={() => pick(n)}>
            {x.name}
          </button>
        ))}
      </div>

      <div className="pb-stage">
        <Stage nodes={s.nodes} edges={s.edges} active={step.active} dim={step.dim} flows={step.flows} badges={step.badges} runKey={`${s.id}-${sc}-${i}`} speed={speed} paused={!visible} />
      </div>

      <div className="pb-panels">
        {step.panels.map((p) => (
          <div className="pb-panel" key={p.label}>
            <b>{p.label}</b>
            <ul>
              {p.items.length === 0 && <li className="empty">empty</li>}
              {p.items.map((x) => (
                <li key={`${x.k}-${x.v}-${x.tag}`} className={`pb-item${x.tag ? ` tag-${x.tag}` : ""}`}>
                  <code>{x.k}</code>
                  <span>{x.v}</span>
                  {x.tag && <em>{tagLabel[x.tag]}</em>}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="pb-step" aria-live="polite">
        <span className="lab-kicker">
          Step {i + 1} / {scenario.steps.length}
        </span>
        <div key={`${sc}-${i}`} className="lab-enter">
          <h4>{step.title}</h4>
          <p>{step.text}</p>
        </div>
        <div className="pb-ctl">
          <button type="button" className="lab-btn" disabled={i === 0} onClick={() => (setPlaying(false), setI(i - 1))} aria-label="Previous step">
            <Icon name="back" />
          </button>
          <button type="button" className="lab-btn primary" onClick={() => (i >= last ? (setI(0), setPlaying(true)) : setPlaying((p) => !p))}>
            <Icon name={playing ? "pause" : i >= last ? "replay" : "play"} /> {playing ? "Pause" : i >= last ? "Replay" : "Play"}
          </button>
          <button type="button" className="lab-btn" disabled={i >= last} onClick={() => (setPlaying(false), setI(i + 1))} aria-label="Next step">
            <Icon name="next" />
          </button>
          <ol className="pb-dots" aria-label="Steps">
            {scenario.steps.map((_, n) => (
              <li key={n}>
                <button type="button" aria-label={`Go to step ${n + 1}`} className={n === i ? "on" : n < i ? "past" : ""} onClick={() => (setPlaying(false), setI(n))} />
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
