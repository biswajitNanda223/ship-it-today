"use client";

import {
  Background,
  Controls,
  Handle,
  MarkerType,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import { useNarrow } from "./useNarrow";
import { memo, startTransition, useEffect, useMemo, useRef, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ceiling, Simulation, THREADS, type Mode, type ProcSnapshot, type Stats } from "./engine";

const MODES: Record<Mode, { name: string; short: string; info: string }> = {
  loop: {
    name: "Event loop, async handler (Fastify async, FastAPI async def)",
    short: "event loop",
    info: "One thread per process runs every handler. While a handler awaits I/O the loop runs others, so thousands of requests can wait at once. CPU work is serial: capacity per process is 1000 ÷ CPU ms requests per second, on one core. Extra cores help only if you add processes.",
  },
  blockio: {
    name: "Event loop, handler blocks on I/O (requests.get in async def, readFileSync)",
    short: "event loop (blocked by I/O)",
    info: "The handler holds the loop while it waits, so nothing else on that process runs. Capacity per process collapses to 1000 ÷ (CPU ms + I/O ms), and the core sits idle during the wait. Latency climbs while CPU use stays low. This is the classic reason an async server feels slow.",
  },
  threads: {
    name: "Thread pool, plain def (FastAPI), 40 threads, GIL",
    short: "thread pool + GIL",
    info: "Each request gets one of 40 threads, so blocking I/O is fine and up to 40 requests overlap their waits. But the GIL lets one thread run Python at a time, so CPU capacity per process is still 1000 ÷ CPU ms on one core. With long I/O waits, more than 40 concurrent requests queue for a thread.",
  },
  pool: {
    name: "Event loop + CPU offloaded to workers (worker_threads, process pool)",
    short: "loop + worker pool",
    info: "The loop only coordinates. CPU-heavy slices run on a pool as wide as the core count, truly in parallel, so one process can now use every core. Real systems add messaging overhead that this model ignores.",
  },
};

interface Preset {
  n: string;
  m: Mode;
  C: number;
  P: number;
  R: number;
  U: number;
  I: number;
}
const PRESETS: Preset[] = [
  { n: "Fastify, 1 process", m: "loop", C: 4, P: 1, R: 150, U: 5, I: 50 },
  { n: "FastAPI async def", m: "loop", C: 4, P: 1, R: 150, U: 5, I: 50 },
  { n: "FastAPI plain def", m: "threads", C: 4, P: 1, R: 150, U: 5, I: 50 },
  { n: "Blocking call in async", m: "blockio", C: 4, P: 1, R: 40, U: 5, I: 50 },
  { n: "4 workers on 4 cores", m: "loop", C: 4, P: 4, R: 600, U: 5, I: 50 },
  { n: "CPU-heavy, 1 process", m: "loop", C: 4, P: 1, R: 60, U: 40, I: 5 },
  { n: "CPU-heavy with GIL threads", m: "threads", C: 4, P: 1, R: 60, U: 40, I: 5 },
  { n: "CPU-heavy + worker pool", m: "pool", C: 4, P: 1, R: 60, U: 40, I: 5 },
  { n: "Too many workers", m: "loop", C: 2, P: 12, R: 300, U: 5, I: 50 },
];

interface Point {
  s: number;
  p50: number;
  p95: number;
  p99: number;
  tp: number;
}
interface View {
  t: number;
  stats: Stats;
  util: number;
  busy: number;
  procs: ProcSnapshot[];
  backlog: number;
  dropped: number;
  inSystem: number;
  hist: Point[];
}

const fmt = (x: number) => (x >= 100 ? x.toFixed(0) : x >= 10 ? x.toFixed(1) : x.toFixed(2));
const WARM_MS = 4000;

function makeSim(c: {
  mode: Mode;
  cores: number;
  procs: number;
  rps: number;
  cpuMs: number;
  ioMs: number;
}) {
  const s = new Simulation(c);
  s.advance(WARM_MS);
  return s;
}
function viewOf(s: Simulation, hist: Point[]): View {
  return {
    t: s.t,
    stats: s.stats(),
    util: s.utilisation(),
    busy: s.busyEma,
    procs: s.snapshot(),
    backlog: s.backlog(),
    dropped: s.dropped,
    inSystem: s.inSystem,
    hist,
  };
}

/* ---------- React Flow nodes ---------- */
type SimData = Record<string, unknown> & {
  title: string;
  sub?: string;
  lines?: string[];
  queue?: number;
  wait?: number;
  state?: "run" | "idle" | "blocked";
  cores?: number;
  busy?: number;
};
type SimNode = Node<SimData, "sim">;

const sides = [
  ["l", Position.Left],
  ["r", Position.Right],
] as const;

const SimNodeView = memo(function SimNodeView({ data }: NodeProps<SimNode>) {
  const cls = data.state === "blocked" ? "bad" : data.state === "run" ? "warn" : "plain";
  return (
    <div className={`sl-node ${cls}${data.cores ? " wide" : ""}`}>
      {sides.map(([k, pos]) => [
        <Handle key={`${k}s`} id={`${k}-s`} type="source" position={pos} isConnectable={false} />,
        <Handle key={`${k}t`} id={`${k}-t`} type="target" position={pos} isConnectable={false} />,
      ])}
      <div className="hd">
        <b>{data.title}</b>
      </div>
      {data.sub && <div className="s">{data.sub}</div>}
      {data.queue !== undefined && (
        <div className="bar q" title="ready queue">
          <i style={{ width: `${Math.min(100, data.queue * 4)}%` }} />
        </div>
      )}
      {data.wait !== undefined && (
        <div className="bar" title="waiting on I/O" style={{ marginTop: 4 }}>
          <i style={{ width: `${Math.min(100, data.wait)}%`, background: "var(--sl-cyan)" }} />
        </div>
      )}
      {data.cores ? (
        <div className="sl-cores">
          {Array.from({ length: data.cores }, (_, i) => (
            <div className="sl-core" key={i} title={`core ${i}`}>
              <i style={{ height: `${Math.max(0, Math.min(1, (data.busy ?? 0) - i)) * 100}%` }} />
              <span>{i}</span>
            </div>
          ))}
        </div>
      ) : null}
      {data.lines?.map((l) => (
        <div className="m" key={l}>
          {l}
        </div>
      ))}
    </div>
  );
});
const simNodeTypes = { sim: SimNodeView };

const SHOWN = 8;
function buildGraph(
  view: View,
  c: { mode: Mode; cores: number; procs: number; rps: number },
): { nodes: SimNode[]; edges: Edge[] } {
  const shown = Math.min(c.procs, SHOWN);
  const rowH = 118;
  const midY = ((shown - 1) * rowH) / 2;
  const nodes: SimNode[] = [
    {
      id: "clients",
      type: "sim",
      position: { x: 0, y: midY },
      data: { title: "Clients", sub: "Poisson arrivals", lines: [`${fmt(c.rps)} req/s offered`] },
    },
    {
      id: "lb",
      type: "sim",
      position: { x: 250, y: midY },
      data: {
        title: "Load balancer",
        sub: "round robin",
        lines: [`${fmt(view.stats.throughput)} req/s served`],
      },
    },
  ];
  const edges: Edge[] = [];
  const mk = (
    id: string,
    source: string,
    target: string,
    w: number,
    color: string,
    label?: string,
    dash?: boolean,
  ): Edge => ({
    id,
    source,
    target,
    sourceHandle: "r-s",
    targetHandle: "l-t",
    animated: w > 0,
    label,
    type: "smoothstep",
    style: { stroke: color, strokeWidth: 1.4 + w, strokeDasharray: dash ? "6 5" : undefined },
    labelStyle: { fontFamily: "var(--mono)", fontSize: 11 },
    labelBgPadding: [4, 2],
    labelBgBorderRadius: 4,
    markerEnd: { type: MarkerType.ArrowClosed, color },
  });
  edges.push(mk("e-c", "clients", "lb", Math.min(4, Math.log10(1 + c.rps)), "var(--purple)"));
  for (let i = 0; i < shown; i++) {
    const p = view.procs[i];
    const state = p.blocked ? "blocked" : p.running > 0 ? "run" : "idle";
    const stateText = p.blocked
      ? "BLOCKED on I/O"
      : p.running > 0
        ? c.mode === "pool"
          ? `${p.running} workers on CPU`
          : "running on CPU"
        : "idle in epoll";
    nodes.push({
      id: `p${i}`,
      type: "sim",
      position: { x: 500, y: i * rowH },
      data: {
        title: `Process ${i + 1}`,
        sub: MODES[c.mode].short,
        state,
        queue: p.queue,
        wait: (p.waitingIo / Math.max(1, c.mode === "threads" ? THREADS : 40)) * 100,
        lines: [stateText, `queue ${p.queue} · in I/O ${p.waitingIo}`],
      },
    });
    edges.push(mk(`e-lb${i}`, "lb", `p${i}`, 1, "var(--purple)"));
    edges.push(
      mk(`e-cpu${i}`, `p${i}`, "cores", p.running > 0 && !p.blocked ? 2.5 : 0, "var(--sl-bad)"),
    );
    edges.push(
      mk(`e-io${i}`, `p${i}`, "io", p.waitingIo > 0 ? 1.5 : 0, "var(--sl-cyan)", undefined, true),
    );
  }
  if (c.procs > shown) {
    nodes.push({
      id: "more",
      type: "sim",
      position: { x: 500, y: shown * rowH },
      data: {
        title: `+${c.procs - shown} more`,
        sub: "same behaviour",
        lines: [`${c.procs} processes in total`],
      },
    });
  }
  const totalIo = view.procs.reduce((a, p) => a + p.waitingIo, 0);
  nodes.push(
    {
      id: "cores",
      type: "sim",
      position: { x: 820, y: Math.max(0, midY - 90) },
      data: {
        title: `${c.cores} CPU core${c.cores > 1 ? "s" : ""}`,
        sub: "red = busy",
        cores: c.cores,
        busy: view.busy,
        lines: [`${(view.util * 100).toFixed(0)}% utilised`],
      },
    },
    {
      id: "io",
      type: "sim",
      position: { x: 820, y: midY + 110 },
      data: { title: "Database / API", sub: "I/O wait", lines: [`${totalIo} requests waiting`] },
    },
  );
  return { nodes, edges };
}

/* Charts only re-render when a new history sample arrives (every 250 sim-ms), not on every paint. */
const SimCharts = memo(function SimCharts({
  hist,
  yMax,
  base,
  rps,
  cap,
}: {
  hist: Point[];
  yMax: number;
  base: number;
  rps: number;
  cap: number;
}) {
  return (
    <div className="sl-grid sl-g2">
      <div className="sl-card">
        <h3>Latency over the last 35 s (ms)</h3>
        <div className="sl-chart" role="img" aria-label="p50, p95 and p99 latency over time">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={hist} margin={{ top: 10, right: 8, bottom: 0, left: -10 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis
                dataKey="s"
                type="number"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(v: number) => `${v.toFixed(0)}s`}
                tick={{ fontSize: 11 }}
                stroke="var(--muted)"
              />
              <YAxis
                domain={[0, yMax]}
                tickFormatter={(v: number) => fmt(v)}
                tick={{ fontSize: 11 }}
                stroke="var(--muted)"
                allowDataOverflow
              />
              <Tooltip
                formatter={(v) => `${fmt(Number(v))} ms`}
                labelFormatter={(l) => `t = ${Number(l).toFixed(1)} s`}
              />
              <ReferenceLine
                y={base}
                stroke="var(--muted)"
                strokeDasharray="5 4"
                label={{
                  value: "unloaded",
                  fontSize: 10,
                  fill: "var(--muted)",
                  position: "insideTopLeft",
                }}
              />
              <Line
                dataKey="p50"
                name="p50"
                stroke="var(--sl-ok)"
                dot={false}
                strokeWidth={2}
                isAnimationActive={false}
              />
              <Line
                dataKey="p95"
                name="p95"
                stroke="var(--sl-bad)"
                dot={false}
                strokeWidth={2.5}
                isAnimationActive={false}
              />
              <Line
                dataKey="p99"
                name="p99"
                stroke="var(--purple)"
                dot={false}
                strokeWidth={1.5}
                strokeDasharray="4 3"
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div className="sl-card">
        <h3>Throughput against offered load (req/s)</h3>
        <div
          className="sl-chart"
          role="img"
          aria-label="Throughput over time against the offered load and the ceiling"
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={hist} margin={{ top: 10, right: 8, bottom: 0, left: -10 }}>
              <CartesianGrid stroke="var(--line)" vertical={false} />
              <XAxis
                dataKey="s"
                type="number"
                domain={["dataMin", "dataMax"]}
                tickFormatter={(v: number) => `${v.toFixed(0)}s`}
                tick={{ fontSize: 11 }}
                stroke="var(--muted)"
              />
              <YAxis
                domain={[0, Math.max(rps, cap) * 1.15]}
                tickFormatter={(v: number) => fmt(v)}
                tick={{ fontSize: 11 }}
                stroke="var(--muted)"
                allowDataOverflow
              />
              <Tooltip
                formatter={(v) => `${fmt(Number(v))}/s`}
                labelFormatter={(l) => `t = ${Number(l).toFixed(1)} s`}
              />
              <ReferenceLine
                y={rps}
                stroke="var(--purple)"
                strokeDasharray="5 4"
                label={{
                  value: "offered",
                  fontSize: 10,
                  fill: "var(--purple)",
                  position: "insideTopLeft",
                }}
              />
              <ReferenceLine
                y={cap}
                stroke="var(--sl-bad)"
                strokeDasharray="2 3"
                label={{
                  value: "ceiling",
                  fontSize: 10,
                  fill: "var(--sl-bad)",
                  position: "insideBottomRight",
                }}
              />
              <Line
                dataKey="tp"
                name="served"
                stroke="var(--sl-ok)"
                dot={false}
                strokeWidth={2.5}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
});

/* ---------- component ---------- */
export function Simulator() {
  const narrow = useNarrow();
  const [mode, setMode] = useState<Mode>("loop");
  const [cores, setCores] = useState(4);
  const [procs, setProcs] = useState(1);
  const [rps, setRps] = useState(150);
  const [cpuMs, setCpuMs] = useState(5);
  const [ioMs, setIoMs] = useState(50);
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [view, setView] = useState<View>(() =>
    viewOf(makeSim({ mode: "loop", cores: 4, procs: 1, rps: 150, cpuMs: 5, ioMs: 50 }), []),
  );

  const rootRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(true);
  const simRef = useRef<Simulation | null>(null);
  const loadRef = useRef({ rps, cpuMs, ioMs });
  const playRef = useRef({ speed, paused });

  useEffect(() => {
    loadRef.current = { rps, cpuMs, ioMs };
    simRef.current?.setLoad({ rps, cpuMs, ioMs });
  }, [rps, cpuMs, ioMs]);
  useEffect(() => {
    playRef.current = { speed, paused };
  }, [speed, paused]);
  // do no work while the simulator is scrolled off screen or the tab is hidden
  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => (visibleRef.current = e.isIntersecting), {
      rootMargin: "120px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // one simulation per structure (mode, cores, processes); load changes keep it running
  useEffect(() => {
    const sim = makeSim({ mode, cores, procs, ...loadRef.current, cpuMs: loadRef.current.cpuMs });
    simRef.current = sim;
    const hist: Point[] = [];
    let histOut: Point[] = [];
    let nextSample = sim.t + 250;
    let last = performance.now();
    let acc = 0;
    let lastPaint = 0;
    let raf = 0;
    const frame = (now: number) => {
      if (!visibleRef.current || document.hidden) {
        last = now;
        raf = requestAnimationFrame(frame);
        return;
      }
      const dt = Math.min(100, now - last);
      last = now;
      if (!playRef.current.paused) {
        acc += dt * playRef.current.speed;
        const n = Math.min(200, Math.floor(acc));
        acc -= Math.floor(acc);
        sim.advance(n);
        while (sim.t >= nextSample) {
          const st = sim.stats();
          hist.push({
            s: nextSample / 1000,
            p50: st.p50,
            p95: st.p95,
            p99: st.p99,
            tp: st.throughput,
          });
          if (hist.length > 140) hist.shift();
          nextSample += 250;
          histOut = hist.slice();
        }
      }
      if (now - lastPaint > 125) {
        lastPaint = now;
        startTransition(() => setView(viewOf(sim, histOut)));
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [mode, cores, procs]);

  const apply = (p: Preset) => {
    setMode(p.m);
    setCores(p.C);
    setProcs(p.P);
    setRps(p.R);
    setCpuMs(p.U);
    setIoMs(p.I);
  };

  const cfg = useMemo(
    () => ({ mode, cores, procs, rps, cpuMs, ioMs }),
    [mode, cores, procs, rps, cpuMs, ioMs],
  );
  const cap = ceiling(cfg);
  const base = cpuMs + ioMs;
  const [cache] = useState(() => new Map<string, { key: string; v: unknown }>());
  const graph = useMemo(() => {
    const g = buildGraph(view, cfg);
    // reuse unchanged node/edge objects so React Flow only re-renders what changed
    const keep = <T extends { id: string }>(x: T): T => {
      const key = JSON.stringify(x);
      const hit = cache.get(x.id);
      if (hit && hit.key === key) return hit.v as T;
      cache.set(x.id, { key, v: x });
      return x;
    };
    return { nodes: g.nodes.map(keep), edges: g.edges.map(keep) };
  }, [view, cfg, cache]);
  const { stats } = view;
  const overloaded = rps > cap * 1.02;

  let diag: string;
  if (view.t < WARM_MS + 1500) diag = "Warming up. Watch throughput settle against the ceiling.";
  else if (view.dropped > 0)
    diag = `Overloaded: ${fmt(rps)} req/s offered against a ceiling of about ${fmt(cap)}. The queue grew until requests were dropped.`;
  else if (overloaded)
    diag = `Offered load ${rps} req/s is above the ceiling of about ${fmt(cap)}/s. The backlog and p95 keep growing.`;
  else if (mode === "blockio" && stats.p95 > base * 3)
    diag = `The loop is frozen during each I/O wait. Cores are only ${(view.util * 100).toFixed(0)}% busy but requests queue. Make the call awaitable or move it off the loop.`;
  else if (mode !== "pool" && procs < cores && rps > cap * 0.8)
    diag = `This is close to one core's limit while ${(cores - view.busy).toFixed(1)} cores are idle. Add processes to use them.`;
  else if (procs > cores * 1.5)
    diag = `More processes than cores: they fight for time slices and cost memory, but add no throughput beyond ${cores} cores.`;
  else if (stats.p95 > base * 3)
    diag = `p95 is ${(stats.p95 / base).toFixed(1)}× the unloaded latency. Queueing is starting, so the system is near saturation.`;
  else
    diag = `Healthy: ${(view.util * 100).toFixed(0)}% core use, latency near the unloaded ${fmt(base)} ms. Raise the load or the CPU time to find the edge.`;

  const tiles: [string, string, boolean?][] = [
    ["Throughput", `${fmt(stats.throughput)}/s`],
    ["Ceiling (upper bound)", `${fmt(cap)}/s`],
    ["p50 latency", `${fmt(stats.p50)} ms`],
    ["p95 latency", `${fmt(stats.p95)} ms`, stats.p95 > base * 3],
    ["p99 latency", `${fmt(stats.p99)} ms`],
    ["Core use", `${(view.util * 100).toFixed(0)}%`],
    ["Waiting in queues", String(view.backlog)],
    ["Dropped", String(view.dropped), view.dropped > 0],
  ];
  const yMax = Math.max(base * 1.6, ...view.hist.map((h) => h.p99));

  return (
    <div ref={rootRef}>
      <div className="sl-row sl-mt" role="group" aria-label="Presets">
        {PRESETS.map((p) => (
          <button key={p.n} type="button" className="sl-btn" onClick={() => apply(p)}>
            {p.n}
          </button>
        ))}
      </div>
      <div className="sl-sim sl-mt">
        <div className="sl-card sl-ctl sl-sticky">
          <div>
            <label htmlFor="sim-mode">Execution model</label>
            <select id="sim-mode" value={mode} onChange={(e) => setMode(e.target.value as Mode)}>
              {(Object.keys(MODES) as Mode[]).map((k) => (
                <option key={k} value={k}>
                  {MODES[k].name}
                </option>
              ))}
            </select>
          </div>
          <Range id="sim-c" label="CPU cores" v={cores} min={1} max={16} on={setCores} />
          <Range
            id="sim-p"
            label="Server processes (workers)"
            v={procs}
            min={1}
            max={16}
            on={setProcs}
          />
          <Range
            id="sim-r"
            label="Incoming requests / s"
            v={rps}
            min={10}
            max={3000}
            step={10}
            on={setRps}
          />
          <Range
            id="sim-u"
            label="CPU time per request, ms"
            v={cpuMs}
            min={0.5}
            max={60}
            step={0.5}
            on={setCpuMs}
          />
          <Range
            id="sim-i"
            label="I/O wait per request (DB, API), ms"
            v={ioMs}
            min={0}
            max={300}
            step={5}
            on={setIoMs}
          />
          <div>
            <label htmlFor="sim-s">Speed</label>
            <select id="sim-s" value={speed} onChange={(e) => setSpeed(+e.target.value)}>
              <option value={0.25}>0.25× (slow motion)</option>
              <option value={1}>1× real time</option>
              <option value={4}>4×</option>
            </select>
          </div>
          <div className="sl-row">
            <button
              type="button"
              className="sl-btn"
              aria-pressed={paused}
              onClick={() => setPaused((p) => !p)}
            >
              {paused ? "Resume" : "Pause"}
            </button>
          </div>
        </div>
        <div className="sl-grid" style={{ minWidth: 0 }}>
          <div className="sl-flow tall sim" aria-label="Request flow through the server">
            {narrow && <div className="sl-hint">Drag to pan, pinch to zoom</div>}
            <ReactFlow
              key={`${mode}-${procs}-${cores}-${narrow}`}
              nodes={graph.nodes}
              edges={graph.edges}
              nodeTypes={simNodeTypes}
              fitView={!narrow}
              fitViewOptions={{ padding: 0.08 }}
              defaultViewport={narrow ? { x: 8, y: 24, zoom: 0.62 } : undefined}
              minZoom={0.25}
              maxZoom={1.4}
              nodesConnectable={false}
              nodesDraggable={false}
              elementsSelectable={false}
              zoomOnScroll={false}
              preventScrolling={false}
            >
              <Background gap={24} color="var(--line)" />
              <Controls showInteractive={false} position="bottom-right" />
            </ReactFlow>
          </div>
          <div className="sl-stats">
            {tiles.map(([k, v, bad]) => (
              <div key={k} className={`sl-stat${bad ? " bad" : ""}`}>
                <b>{v}</b>
                <span>{k}</span>
              </div>
            ))}
          </div>
          <SimCharts hist={view.hist} yMax={yMax} base={base} rps={rps} cap={cap} />
          <div
            className={`sl-callout${overloaded || view.dropped > 0 ? " bad" : ""}`}
            aria-live="polite"
          >
            <p className="sl-diag">{diag}</p>
          </div>
        </div>
      </div>
      <div className="sl-card sl-mt">
        <h3>{MODES[mode].name}</h3>
        <p>{MODES[mode].info}</p>
      </div>
    </div>
  );
}

function Range({
  id,
  label,
  v,
  min,
  max,
  step = 1,
  on,
}: {
  id: string;
  label: string;
  v: number;
  min: number;
  max: number;
  step?: number;
  on: (n: number) => void;
}) {
  return (
    <div>
      <label htmlFor={id}>
        {label}
        <span className="v">{v}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={v}
        onChange={(e) => on(+e.target.value)}
      />
    </div>
  );
}
