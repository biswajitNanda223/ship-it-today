"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon, SpeedControl } from "./Controls";
import { useHotkeys, useInterval } from "./hooks";
import { HexDump } from "./HexDump";
import { Sequence } from "./Sequence";
import { Stage } from "./Stage";
import { useT } from "./i18n";
import { setPrefs, usePrefs } from "./store";
import type { Flow, Packet, ProtocolLesson } from "./types";

interface Props {
  lesson: ProtocolLesson;
  index: number;
  total: number;
  prev?: { href: string; title: string };
  next?: { href: string; title: string };
}

const fmtSize = (n: number) => (n ? `${n.toLocaleString("en-US")} B` : "—");

export function ProtocolLessonView({ lesson, index, total, prev, next }: Props) {
  const { speed, done } = usePrefs();
  const t = useT();
  const [stage, setStage] = useState(0);
  const [selected, setSelected] = useState(0);
  const [view, setView] = useState<"network" | "sequence">("network");
  const [playing, setPlaying] = useState(false);
  const [runs, setRuns] = useState(0);
  const last = lesson.stages.length - 1;
  const st = lesson.stages[stage];
  const tableRef = useRef<HTMLDivElement>(null);

  // every packet up to and including the current stage, in order
  const all = useMemo(() => lesson.stages.flatMap((s, si) => s.packets.map((p) => ({ p, stage: si }))), [lesson.stages]);
  const visible = useMemo(() => all.filter((x) => x.stage <= stage), [all, stage]);
  const firstOfStage = useMemo(() => all.findIndex((x) => x.stage === stage), [all, stage]);

  const go = useCallback(
    (n: number) => {
      const next = Math.min(Math.max(n, 0), last);
      setStage(next);
      setRuns((r) => r + 1);
      setSelected(all.findIndex((x) => x.stage === next));
    },
    [last, all],
  );

  useEffect(() => {
    setPrefs({ last: `protocols/${lesson.slug}` });
  }, [lesson.slug]);

  useEffect(() => {
    if (stage === last) setPrefs((p) => (p.done[`protocols/${lesson.slug}`] ? {} : { done: { ...p.done, [`protocols/${lesson.slug}`]: true } }));
  }, [stage, last, lesson.slug]);

  useInterval(
    () => {
      if (stage >= last) setPlaying(false);
      else go(stage + 1);
    },
    3600 / speed,
    playing,
  );

  useHotkeys({
    ArrowRight: () => go(stage + 1),
    ArrowLeft: () => go(stage - 1),
    " ": (e) => {
      e.preventDefault();
      setPlaying((p) => !p);
    },
    r: () => {
      setPlaying(false);
      go(0);
    },
  });

  // keep the newest rows in view as the table grows
  useEffect(() => {
    const box = tableRef.current;
    const row = box?.querySelector<HTMLElement>(`[data-i="${firstOfStage}"]`);
    if (!box || !row) return;
    // scroll only the table, never the page behind it
    const top = row.offsetTop - 80;
    box.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
  }, [firstOfStage]);

  const flows: Flow[] = st.packets.map((p) => ({ from: p.src, to: p.dst, tone: p.tone, label: p.proto }));
  const involved = new Set(st.packets.flatMap((p) => [p.src, p.dst]));
  const dim = lesson.nodes.filter((n) => !involved.has(n.id)).map((n) => n.id);

  const sel: Packet | undefined = all[selected]?.p;
  const isDone = Boolean(done[`protocols/${lesson.slug}`]);

  return (
    <div className="lab-lesson">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <Link href="/protocols">{t("protocolList")}</Link>
          <span>/</span>
          <span className="cap">{lesson.group}</span>
          <span>/</span>
          <span>
            {index + 1} of {total}
          </span>
        </div>
        <div className="lab-title-row">
          <h1>
            {lesson.name} <em>{lesson.full === lesson.name ? "" : lesson.full}</em>
          </h1>
          <div className="lab-chips">
            <span className="lab-chip purple">{lesson.stages.length} stages</span>
            <span className="lab-chip">{all.length} packets</span>
            {isDone && <span className="lab-chip lime">✓ {t("done")}</span>}
          </div>
        </div>
        <p className="lab-lede">{lesson.blurb}</p>
      </header>

      <div className="lab-workbench">
        <section className="lab-stage-card" aria-label="Packet visualiser">
          <div className="lab-stage-top">
            <div className="lab-seg" role="tablist" aria-label="View">
              <button type="button" role="tab" aria-selected={view === "network"} className={view === "network" ? "on" : ""} onClick={() => setView("network")}>
                {t("network")}
              </button>
              <button type="button" role="tab" aria-selected={view === "sequence"} className={view === "sequence" ? "on" : ""} onClick={() => setView("sequence")}>
                {t("sequence")}
              </button>
            </div>
            <div className="lab-stage-actions">
              <SpeedControl />
              <button type="button" className="lab-btn" onClick={() => go(stage - 1)} disabled={stage === 0} aria-label="Previous stage">
                <Icon name="back" />
              </button>
              <button type="button" className="lab-btn primary" onClick={() => setPlaying((p) => !p)} aria-pressed={playing}>
                <Icon name={playing ? "pause" : "play"} /> {playing ? t("pause") : t("play")}
              </button>
              <button type="button" className="lab-btn" onClick={() => go(stage + 1)} disabled={stage === last}>
                <Icon name="step" /> {t("step")}
              </button>
              <button type="button" className="lab-btn" onClick={() => { setPlaying(false); go(0); }}>
                <Icon name="replay" /> {t("reset")}
              </button>
            </div>
          </div>

          <div className="lab-stage-body protocol">
            {view === "network" ? (
              <Stage nodes={lesson.nodes} edges={lesson.edges} active={[...involved]} dim={dim} flows={flows} runKey={`${stage}-${runs}`} speed={speed} />
            ) : (
              <div className="lab-seq-wrap">
                <Sequence nodes={lesson.nodes} packets={visible} current={stage} selected={selected} onSelect={setSelected} />
              </div>
            )}
          </div>

          <div className="lab-timeline" role="tablist" aria-label="Stages">
            <ol>
              {lesson.stages.map((s, i) => (
                <li key={s.title}>
                  <button type="button" role="tab" aria-selected={i === stage} className={`${i === stage ? "on" : ""}${i < stage ? " past" : ""}`} onClick={() => go(i)}>
                    <span className="dot">{i < stage ? "✓" : i + 1}</span>
                    <span className="lbl">{s.short}</span>
                  </button>
                </li>
              ))}
            </ol>
          </div>

          <div className="lab-packets" ref={tableRef}>
            <div className="lab-packets-head">
              <span className="lab-kicker">{t("packetFlow")}</span>
              <span className="lab-legend">
                <i className="tone-req" />request <i className="tone-res" />response <i className="tone-ctl" />control <i className="tone-data" />data <i className="tone-err" />error
              </span>
            </div>
            <table>
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Time</th>
                  <th>Source</th>
                  <th>Destination</th>
                  <th>Protocol</th>
                  <th>Info</th>
                  <th className="num">Size</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ p, stage: s }, i) => (
                  <tr key={i} data-i={i} className={`${i === selected ? "sel" : ""}${s === stage ? " now" : ""}`} onClick={() => setSelected(i)} tabIndex={0} onKeyDown={(e) => (e.key === "Enter" || e.key === " " ? (e.preventDefault(), setSelected(i)) : undefined)} aria-selected={i === selected}>
                    <td>
                      <span className={`no tone-${p.tone}`}>{i + 1}</span>
                    </td>
                    <td className="mono">{p.t.toFixed(4)}</td>
                    <td className="mono">{lesson.nodes.find((n) => n.id === p.src)?.sub ?? p.src}</td>
                    <td className="mono">{lesson.nodes.find((n) => n.id === p.dst)?.sub ?? p.dst}</td>
                    <td>
                      <b>{p.proto}</b>
                    </td>
                    <td className="info">{p.info}</td>
                    <td className="num mono">{fmtSize(p.size)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="lab-side" aria-live="polite">
          <div className="lab-card">
            <span className="lab-kicker">{t("overview")}</span>
            <dl className="lab-facts">
              {lesson.facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="lab-card lab-narrative">
            <div className="lab-narr-head">
              <span className="lab-kicker">
                {t("stage")} {stage + 1} / {lesson.stages.length}
              </span>
            </div>
            <div key={stage} className="lab-enter">
              <h2>{st.title}</h2>
              <p>{st.body}</p>
            </div>
            <div className="lab-narr-nav">
              <button type="button" className="lab-btn" disabled={stage === 0} onClick={() => go(stage - 1)}>
                <Icon name="back" /> {t("back")}
              </button>
              {stage < last ? (
                <button type="button" className="lab-btn primary" onClick={() => go(stage + 1)}>
                  {t("next")}: {lesson.stages[stage + 1].short} <Icon name="next" />
                </button>
              ) : next ? (
                <Link className="lab-btn primary" href={next.href}>
                  {t("nextProtocol")} <Icon name="next" />
                </Link>
              ) : (
                <Link className="lab-btn primary" href="/protocols">
                  {t("finish")} <Icon name="next" />
                </Link>
              )}
            </div>
          </div>

          <div className="lab-card">
            <div className="lab-narr-head">
              <span className="lab-kicker">{t("packetDecode")}</span>
              {sel && <span className="lab-pill">#{selected + 1}</span>}
            </div>
            {sel ? (
              <>
                <p className="lab-decode-info">
                  <b>{sel.proto}</b> · {sel.info}
                </p>
                {sel.explain && <p className="lab-explain">{sel.explain}</p>}
                {sel.layers ? <HexDump key={`${selected}-${lesson.slug}`} layers={sel.layers} /> : <p className="lab-muted">This step is not a packet you could capture, or its bytes are not shown. The explanation above covers what happens.</p>}
                {sel.layers && sel.size > 0 && <p className="lab-muted small">Bytes shown are the packet as captured. Illustrative addresses and sequence numbers; checksums are computed.</p>}
              </>
            ) : (
              <p className="lab-muted">Select a packet in the table to see its bytes.</p>
            )}
          </div>

          <div className="lab-card">
            <span className="lab-kicker">{t("takeaways")}</span>
            <ul className="lab-checks plain">
              {lesson.takeaways.map((t) => (
                <li key={t}>
                  <span aria-hidden="true">→</span>
                  {t}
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
