"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { LfuCache } from "./snippets/lfu";
import { LruCache } from "./snippets/lru";
import { TtlCache } from "./snippets/ttl";

/* The simulator runs the very same classes that are shown as code on the page. */

type Policy = "lru" | "lfu" | "ttl";
type Ev = { t: "read"; key: string } | { t: "wait"; ms: number } | { t: "sweep" };

const CAPACITY = 4;
const KEYS = ["A", "B", "C", "D", "E", "F", "G"];
const TTL_MS = 5000;

interface Slot {
  key: string;
  meta: string;
  /** 0–1, drawn as a bar */
  weight: number;
}
interface Result {
  slots: Slot[];
  next?: string;
  last?: { text: string; tone: "hit" | "miss" | "info" };
  evicted: string[];
  hits: number;
  misses: number;
  now: number;
}

/** Replays the events through a fresh cache, so the display is always exactly what the code would hold. */
function run(policy: Policy, events: Ev[]): Result {
  let now = 0;
  const lru = new LruCache<string>(CAPACITY);
  const lfu = new LfuCache<string>(CAPACITY);
  const ttl = new TtlCache<string>(() => now);
  let hits = 0;
  let misses = 0;
  let last: Result["last"];
  let evicted: string[] = [];

  const keysNow = (): string[] => (policy === "lru" ? lru.snapshot() : policy === "lfu" ? lfu.snapshot().map((s) => s.key) : ttl.snapshot().map((s) => s.key));

  for (const ev of events) {
    evicted = [];
    if (ev.t === "wait") {
      now += ev.ms;
      last = { text: `${ev.ms / 1000} s pass…`, tone: "info" };
      continue;
    }
    if (ev.t === "sweep") {
      const before = keysNow();
      const removed = ttl.sweep();
      evicted = before.filter((k) => !keysNow().includes(k));
      last = { text: removed ? `sweep() removed ${removed} expired ${removed === 1 ? "entry" : "entries"}` : "sweep(): nothing had expired", tone: "info" };
      continue;
    }
    const before = keysNow();
    const hit = (policy === "lru" ? lru.get(ev.key) : policy === "lfu" ? lfu.get(ev.key) : ttl.get(ev.key)) !== undefined;
    if (hit) {
      hits++;
      last = { text: `read ${ev.key}: HIT`, tone: "hit" };
    } else {
      misses++;
      if (policy === "lru") lru.set(ev.key, ev.key);
      else if (policy === "lfu") lfu.set(ev.key, ev.key);
      else ttl.set(ev.key, ev.key, TTL_MS);
      const after = keysNow();
      evicted = before.filter((k) => !after.includes(k) && k !== ev.key);
      last = { text: `read ${ev.key}: MISS → loaded${evicted.length ? `, evicted ${evicted.join(", ")}` : ""}`, tone: "miss" };
    }
    if (policy === "ttl") {
      // lazy expiry removes the entry on read: show what just disappeared
      const after = keysNow();
      const gone = before.filter((k) => !after.includes(k) && k !== ev.key);
      if (gone.length) evicted = gone;
    }
  }

  let slots: Slot[] = [];
  let next: string | undefined;
  if (policy === "lru") {
    const s = lru.snapshot();
    slots = s.map((key, i) => ({ key, meta: i === 0 ? "oldest" : i === s.length - 1 ? "newest" : "", weight: (i + 1) / CAPACITY }));
    next = s[0];
  } else if (policy === "lfu") {
    const s = lfu.snapshot();
    const max = Math.max(1, ...s.map((x) => x.hits));
    slots = s.map((x) => ({ key: x.key, meta: `${x.hits} ${x.hits === 1 ? "hit" : "hits"}`, weight: x.hits / max }));
    let min = Infinity;
    for (const x of s) {
      if (x.hits < min) {
        min = x.hits;
        next = x.key;
      }
    }
  } else {
    const s = ttl.snapshot();
    slots = s.map((x) => ({ key: x.key, meta: `${(x.remainingMs / 1000).toFixed(0)} s left`, weight: x.remainingMs / TTL_MS }));
    next = [...s].sort((a, b) => a.remainingMs - b.remainingMs)[0]?.key;
  }
  return { slots, next, last, evicted, hits, misses, now };
}

const SAMPLES: Record<Policy, { label: string; events: Ev[]; note: string }> = {
  lru: { label: "Play an example", events: ["A", "B", "C", "D", "A", "E", "F"].map((key) => ({ t: "read", key }) as Ev), note: "A is read again, so it counts as recent. E and F push out B and C instead." },
  lfu: { label: "Play an example", events: ["A", "A", "A", "B", "C", "D", "E", "F"].map((key) => ({ t: "read", key }) as Ev), note: "A has three hits, so it outlives everything. E and F push out B and C (one hit each)." },
  ttl: { label: "Play an example", events: [{ t: "read", key: "A" }, { t: "read", key: "B" }, { t: "wait", ms: 3000 }, { t: "read", key: "C" }, { t: "wait", ms: 3000 }, { t: "read", key: "A" }, { t: "sweep" }], note: "After 6 s, A and B (5 s TTL) are stale: reading A is a miss, and the sweep removes B." },
};

const name: Record<Policy, string> = { lru: "LRU", lfu: "LFU", ttl: "TTL" };

export function EvictionLab({ policy }: { policy: Policy }) {
  const [events, setEvents] = useState<Ev[]>([]);
  const [playing, setPlaying] = useState(false);
  const queue = useRef<Ev[]>([]);

  const result = useMemo(() => run(policy, events), [policy, events]);
  const reads = useMemo(() => events.filter((e): e is Extract<Ev, { t: "read" }> => e.t === "read"), [events]);
  // what the other two policies would hold after the same reads (time ignored)
  const others = useMemo(() => (["lru", "lfu"] as const).map((p) => ({ p, r: run(p, reads) })), [reads]);

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const next = queue.current.shift();
      if (!next) {
        setPlaying(false);
        return;
      }
      setEvents((e) => [...e, next]);
    }, 900);
    return () => window.clearInterval(id);
  }, [playing]);

  const push = (ev: Ev) => setEvents((e) => [...e, ev]);
  const reset = () => {
    queue.current = [];
    setPlaying(false);
    setEvents([]);
  };
  const play = () => {
    reset();
    queue.current = [...SAMPLES[policy].events];
    setPlaying(true);
  };

  const total = result.hits + result.misses;
  const slots: (Slot | null)[] = [...result.slots, ...Array.from({ length: Math.max(0, CAPACITY - result.slots.length) }, () => null)];

  return (
    <div className="pb-evict">
      <div className="pb-evict-top">
        <div>
          <b>Live {name[policy]} cache</b>
          <small>
            capacity {CAPACITY} · the same {name[policy]} class as the code below
          </small>
        </div>
        <div className="pb-evict-stats" aria-live="polite">
          <span>
            hits <b>{result.hits}</b>
          </span>
          <span>
            misses <b>{result.misses}</b>
          </span>
          <span>
            hit rate <b>{total ? Math.round((result.hits / total) * 100) : 0}%</b>
          </span>
          {policy === "ttl" && (
            <span>
              clock <b>{(result.now / 1000).toFixed(0)} s</b>
            </span>
          )}
        </div>
      </div>

      <div className="pb-slots" role="list" aria-label={`${name[policy]} cache contents`}>
        {slots.map((s, i) => (
          <div key={s ? s.key : `empty-${i}`} role="listitem" className={`pb-slot${s ? "" : " empty"}${s && s.key === result.next && result.slots.length >= CAPACITY ? " next" : ""}${s && result.last?.tone === "miss" && result.last.text.startsWith(`read ${s.key}:`) ? " fresh" : ""}`}>
            {s ? (
              <>
                <strong>{s.key}</strong>
                <span>{s.meta || " "}</span>
                <i style={{ width: `${Math.max(8, s.weight * 100)}%` }} />
                {s.key === result.next && result.slots.length >= CAPACITY && <em>next to go</em>}
              </>
            ) : (
              <span>empty</span>
            )}
          </div>
        ))}
      </div>

      <p className={`pb-last ${result.last?.tone ?? "info"}`} aria-live="polite">
        {result.last ? result.last.text : "Read a key to begin: each button loads it into the cache if it isn't already there."}
        {result.evicted.length > 0 && <b> · evicted {result.evicted.join(", ")}</b>}
      </p>

      <div className="pb-keys" role="group" aria-label="Read a key">
        {KEYS.map((k) => (
          <button key={k} type="button" className="lab-btn" onClick={() => push({ t: "read", key: k })} disabled={playing}>
            read {k}
          </button>
        ))}
      </div>
      <div className="pb-keys">
        {policy === "ttl" && (
          <>
            <button type="button" className="lab-btn" onClick={() => push({ t: "wait", ms: 1000 })} disabled={playing}>
              wait 1 s
            </button>
            <button type="button" className="lab-btn" onClick={() => push({ t: "wait", ms: 3000 })} disabled={playing}>
              wait 3 s
            </button>
            <button type="button" className="lab-btn" onClick={() => push({ t: "sweep" })} disabled={playing}>
              sweep()
            </button>
          </>
        )}
        <button type="button" className="lab-btn primary" onClick={play} disabled={playing}>
          {playing ? "Playing…" : `▶ ${SAMPLES[policy].label}`}
        </button>
        <button type="button" className="lab-btn" onClick={reset}>
          Reset
        </button>
      </div>
      <p className="pb-note">{SAMPLES[policy].note}</p>

      {policy !== "ttl" && reads.length > 0 && (
        <div className="pb-versus" aria-label="The same reads under each policy">
          <b>The same {reads.length} reads under each policy</b>
          {others.map(({ p, r }) => (
            <div key={p} className={p === policy ? "on" : ""}>
              <span>{name[p]}</span>
              <code>{r.slots.map((s) => s.key).join(" ") || "—"}</code>
              <small>
                {r.hits} hit{r.hits === 1 ? "" : "s"} · {r.misses} miss{r.misses === 1 ? "" : "es"}
              </small>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
