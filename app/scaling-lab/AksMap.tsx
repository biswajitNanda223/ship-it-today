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
  type NodeChange,
  type NodeProps,
} from "@xyflow/react";
import { useNarrow } from "./useNarrow";
import { memo, useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  dauToSlider,
  DB_TARGET,
  DEFAULTS,
  milestones,
  model,
  sliderToDau,
  STAGES,
  TARGET,
  type Inputs,
  type Model,
} from "./capacity";

const fN = (n: number) =>
  n >= 1e6
    ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`
    : n >= 1e3
      ? `${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`
      : n >= 10
        ? n.toFixed(0)
        : n >= 1
          ? n.toFixed(1)
          : n.toFixed(2);
const fC = (n: number) => (n >= 10 ? n.toFixed(0) : n >= 1 ? n.toFixed(1) : n.toFixed(2));

const DETAILS: Record<string, { role: string; lever: string }> = {
  users: {
    role: "Real people hitting the site. Peak requests per second = daily active users × requests per user per day ÷ 86,400 × peak factor.",
    lever: "Not a scaling tier. Use the assumptions panel to match your traffic shape.",
  },
  afd: {
    role: "Azure Front Door terminates TLS at the edge, caches static assets and applies WAF rules, so none of that CPU lands on your pods.",
    lever: "Managed. Scales without you. Cache the React bundle here so frontend pods stay tiny.",
  },
  ingress: {
    role: "NGINX ingress (AKS application routing add-on) routes requests to services. Costs roughly 0.1 ms of CPU per request.",
    lever: "Horizontal. At high load run several replicas on their own node pool.",
  },
  frontend: {
    role: "Serves the React app. As a static build it is almost free. With server-side rendering (Next.js) each page costs real CPU.",
    lever:
      "Move static assets to the CDN. If you render on the server, scale horizontally like the backend.",
  },
  backend: {
    role: "FastAPI served by uvicorn. One process uses one core, so a pod with N workers is N processes sharing a pod. Kubernetes guidance favours one process per pod and more replicas.",
    lever:
      "Vertical only until a pod needs roughly 4–8 vCPU or you need HA, then horizontal with HPA at 65% CPU.",
  },
  pgb: {
    role: "Pools many client connections into a few real Postgres connections. Without it, every new pod multiplies open connections.",
    lever: "Run 2 replicas. Cheap on CPU, essential once you have dozens of pods.",
  },
  pg: {
    role: "The primary database. Every cache miss and every task query lands here. It is stateful, so scaling it is the expensive decision.",
    lever: "Vertical first (up to 16–32 vCPU), then read replicas, then partitioning.",
  },
  replicas: {
    role: "Serve read queries so the primary only handles writes. Reads can lag slightly behind the primary.",
    lever: "Horizontal. Add replicas as read load grows; route read-only endpoints to them.",
  },
  cache: {
    role: "Hot data in memory. A high hit rate removes database queries and the ORM CPU spent on them.",
    lever: "Vertical up to one shard, then Redis cluster shards.",
  },
  broker: {
    role: "Holds queued Celery tasks until a worker pulls them. At small scale one Redis does both cache and broker.",
    lever:
      "Split from the cache by 100K users. Move to a RabbitMQ cluster or Service Bus when operations per second near the limit.",
  },
  celery: {
    role: "Background workers. Prefork concurrency equals the CPU request for CPU-bound tasks. These pods burn CPU only when the queue has work.",
    lever:
      "Horizontal with KEDA on queue length. Split queues so slow tasks cannot starve fast ones.",
  },
  ctrl: {
    role: "HPA scales backend pods on CPU. KEDA scales Celery pods on queue length. The cluster autoscaler adds nodes when pods cannot be scheduled.",
    lever:
      "Autoscalers need CPU requests on every pod. HPA reads utilisation relative to the request.",
  },
};

/* ---------- graph ---------- */
const POS: Record<string, [number, number]> = {
  users: [0, 185],
  afd: [260, 185],
  ingress: [520, 185],
  frontend: [520, 0],
  backend: [780, 185],
  pgb: [1040, 185],
  pg: [1300, 185],
  replicas: [1300, 370],
  cache: [1300, 0],
  broker: [780, 370],
  celery: [1040, 370],
  ctrl: [520, 370],
};
const ZONES = [
  { id: "z1", x: -20, y: 140, w: 490, h: 140, label: "Internet and Azure edge", aks: false },
  {
    id: "z2",
    x: 495,
    y: -30,
    w: 765,
    h: 565,
    label: "AKS cluster · 3 availability zones",
    aks: true,
  },
  { id: "z3", x: 1275, y: -30, w: 245, h: 565, label: "Azure managed services", aks: false },
];

type TierData = Record<string, unknown> & {
  title: string;
  sub: string;
  metric: string;
  pods?: number;
  util?: number | null;
  plain?: boolean;
};
type TierNode = Node<TierData, "tier">;
type ZoneNode = Node<{ w: number; h: number; label: string; aks: boolean }, "zone">;
type AnyNode = TierNode | ZoneNode;

const dirs = [
  ["l", Position.Left],
  ["r", Position.Right],
  ["t", Position.Top],
  ["b", Position.Bottom],
] as const;

const TierView = memo(function TierView({ data, selected }: NodeProps<TierNode>) {
  const u = data.util;
  const cls = data.plain ? "plain" : u == null ? "" : u > 0.95 ? "bad" : u > 0.8 ? "warn" : "ok";
  const dots = data.pods ? Math.min(data.pods, 36) : 0;
  return (
    <div className={`sl-node ${cls}${selected ? " sel" : ""}`}>
      {dirs.map(([k, pos]) => [
        <Handle key={`${k}s`} type="source" position={pos} id={`${k}-s`} isConnectable={false} />,
        <Handle key={`${k}t`} type="target" position={pos} id={`${k}-t`} isConnectable={false} />,
      ])}
      <div className="hd">
        <b>{data.title}</b>
        {data.pods ? <span className="bd">×{data.pods}</span> : null}
      </div>
      <div className="s">{data.sub}</div>
      {u != null && !data.plain ? (
        <div className="bar">
          <i style={{ width: `${Math.min(100, u * 100)}%` }} />
        </div>
      ) : null}
      {dots ? (
        <div className="sl-pods">
          {Array.from({ length: dots }, (_, k) => (
            <i key={k} />
          ))}
        </div>
      ) : null}
      <div className="m">
        {(u != null && !data.plain ? `${(u * 100).toFixed(0)}% CPU · ` : "") + data.metric}
      </div>
    </div>
  );
});
const ZoneView = memo(function ZoneView({ data }: NodeProps<ZoneNode>) {
  return (
    <div className={`sl-zone${data.aks ? " aks" : ""}`} style={{ width: data.w, height: data.h }}>
      {data.label}
    </div>
  );
});
const nodeTypes = { tier: TierView, zone: ZoneView };

function visibility(m: Model, i: Inputs): Record<string, boolean> {
  const s = m.stage;
  return {
    users: true,
    afd: s >= 1,
    ingress: true,
    frontend: true,
    backend: true,
    pgb: m.showPgb,
    pg: true,
    replicas: m.pg.replicas > 0,
    cache: s >= 2,
    broker: true,
    celery: true,
    ctrl: i.strategy === "horizontal" && s >= 2,
  };
}

function nodeData(m: Model, i: Inputs): Record<string, TierData> {
  const need = (x: { demand: number; prov: number }) =>
    `need ${fC(x.demand / TARGET)} vCPU · have ${fC(x.prov)}`;
  return {
    users: {
      title: "Users",
      sub: `${fN(i.dau)} daily active`,
      metric: `${fN(m.rps)} req/s at peak`,
      plain: true,
    },
    afd: {
      title: "Azure Front Door",
      sub: "CDN · WAF · TLS",
      metric: "static assets stay at the edge",
      plain: true,
    },
    ingress: {
      title: "Ingress NGINX",
      sub: "AKS application routing",
      pods: m.ingress.pods,
      util: m.ingress.util,
      metric: need(m.ingress),
    },
    frontend: {
      title: "Frontend",
      sub: i.ssr ? "Next.js server rendering" : "static React build, nginx",
      pods: m.front.pods,
      util: m.front.util,
      metric: need(m.front),
    },
    backend: {
      title: "Backend API",
      sub: `FastAPI · uvicorn · ${m.backend.size} vCPU per pod`,
      pods: m.backend.pods,
      util: m.backend.util,
      metric: need(m.backend) + (m.backend.sat ? " · SATURATED" : ""),
    },
    pgb: {
      title: "PgBouncer",
      sub: `${fN(m.conns)} client connections`,
      pods: m.pgb.pods,
      util: m.pgb.util,
      metric: "pools to ≤ 200 server conns",
    },
    pg: {
      title: "PostgreSQL primary",
      sub: "Azure Flexible Server",
      util: m.pg.util,
      metric: `${m.pg.size} vCPU · ${(m.pg.util * 100).toFixed(0)}% busy${m.pg.sat ? " · SATURATED" : ""}`,
    },
    replicas: {
      title: "Read replicas",
      sub: "16 vCPU each",
      pods: m.pg.replicas,
      util: m.pg.replicaUtil,
      metric: "serve ~85% of query CPU",
    },
    cache: {
      title: "Redis cache",
      sub: "Azure Managed Redis",
      pods: m.cache.shards,
      util: m.cache.util,
      metric: `${fN(m.cacheOps)} ops/s`,
    },
    broker: {
      title: m.stage < 2 ? "Redis: cache + broker" : "Broker",
      sub: m.stage < 2 ? "one shared instance" : m.broker.kind,
      util: m.broker.util,
      metric: `${fN(m.brokerOps)} broker ops/s`,
    },
    celery: {
      title: "Celery workers",
      sub: `prefork · concurrency ${m.celery.size}`,
      pods: m.celery.pods,
      util: m.celery.util,
      metric: need(m.celery) + (m.celery.sat ? " · SATURATED" : ""),
    },
    ctrl: {
      title: "HPA · KEDA · Autoscaler",
      sub: "targets 65% CPU, queue length",
      metric: `${m.nodes.count} × ${m.nodes.size} vCPU nodes`,
      plain: true,
    },
  };
}

function buildEdges(m: Model, vis: Record<string, boolean>): Edge[] {
  const W = (v: number) => Math.min(6, 1.4 + Math.log10(Math.max(1, v)) * 0.8);
  const mk = (
    id: string,
    source: string,
    sh: string,
    target: string,
    th: string,
    label: string,
    v: number,
    color = "var(--purple)",
    dash = false,
  ): Edge => ({
    id,
    source,
    target,
    sourceHandle: sh,
    targetHandle: th,
    label,
    animated: v > 0,
    hidden: !(vis[source] && vis[target]),
    type: "smoothstep",
    style: { stroke: color, strokeWidth: W(v), strokeDasharray: dash ? "6 5" : undefined },
    labelStyle: { fontFamily: "var(--mono)", fontSize: 11 },
    labelBgPadding: [4, 2],
    labelBgBorderRadius: 4,
    markerEnd: { type: MarkerType.ArrowClosed, color },
  });
  const dbTarget = m.showPgb ? "pgb" : "pg";
  return [
    mk("e1", "users", "r-s", "afd", "l-t", `${fN(m.rps)}/s`, m.rps),
    mk("e2", "afd", "r-s", "ingress", "l-t", `${fN(m.rps)}/s`, m.rps),
    mk("e3", "ingress", "t-s", "frontend", "b-t", `${fN(m.rps * 0.1)} pages/s`, m.rps * 0.1),
    mk("e4", "ingress", "r-s", "backend", "l-t", `${fN(m.rps)}/s`, m.rps),
    mk(
      "e5",
      "backend",
      "t-s",
      "cache",
      "l-t",
      `${fN(m.cacheOps)} ops/s`,
      m.cacheOps,
      "var(--sl-warn)",
    ),
    mk("e6", "backend", "r-s", dbTarget, "l-t", `${fN(m.sqlReq)} SQL/s`, m.sqlReq, "var(--sl-bad)"),
    mk("e7", "pgb", "r-s", "pg", "l-t", `${fN(m.sql)} SQL/s`, m.sql, "var(--sl-bad)"),
    mk("e8", "backend", "b-s", "broker", "t-t", `${fN(m.tasks)} tasks/s`, m.tasks, "var(--sl-ok)"),
    mk("e9", "celery", "l-s", "broker", "r-t", `pull ${fN(m.tasks)}/s`, m.tasks, "var(--sl-ok)"),
    mk(
      "e10",
      "celery",
      "t-s",
      dbTarget,
      "b-t",
      `${fN(m.sqlTask)} SQL/s`,
      m.sqlTask,
      "var(--sl-bad)",
    ),
    mk("e11", "pg", "b-s", "replicas", "t-t", "replication", m.sql * 0.15, "var(--muted)", true),
    mk("e12", "ctrl", "r-s", "broker", "l-t", "queue length", 1, "var(--muted)", true),
    mk("e13", "ctrl", "t-s", "backend", "b-t", "CPU %", 1, "var(--muted)", true),
  ];
}

/* ---------- component ---------- */
export function AksMap() {
  const [inp, setInp] = useState<Inputs>(DEFAULTS);
  const [sel, setSel] = useState("backend");
  const [playing, setPlaying] = useState(false);
  const [big, setBig] = useState(false);
  const narrow = useNarrow();
  const [moved, setMoved] = useState<Record<string, { x: number; y: number }>>({});
  const set = <K extends keyof Inputs>(k: K, v: Inputs[K]) => setInp((p) => ({ ...p, [k]: v }));

  // heavy graph/model work follows the slider with low priority so dragging stays smooth
  const dinp = useDeferredValue(inp);
  const m = useMemo(() => model(dinp), [dinp]);
  const { dau: _dau, ...rest } = inp;
  void _dau;
  // milestones do not depend on the current user count
  const restKey = JSON.stringify(rest);
  const ms = useMemo(
    () => milestones({ ...(JSON.parse(restKey) as Omit<Inputs, "dau">), dau: 0 }),
    [restKey],
  );
  const vis = useMemo(() => visibility(m, dinp), [m, dinp]);
  const sig = Object.values(vis)
    .map((v) => (v ? 1 : 0))
    .join("");
  const data = useMemo(() => nodeData(m, dinp), [m, dinp]);
  const edges = useMemo(() => buildEdges(m, vis), [m, vis]);
  const nodes = useMemo<AnyNode[]>(() => {
    const z: ZoneNode[] = ZONES.map((zn) => ({
      id: zn.id,
      type: "zone",
      position: { x: zn.x, y: zn.y },
      data: { w: zn.w, h: zn.h, label: zn.label, aks: zn.aks },
      zIndex: -1,
      selectable: false,
      draggable: false,
      focusable: false,
      className: "sl-zonewrap",
    }));
    const t: TierNode[] = Object.keys(POS).map((id) => ({
      id,
      type: "tier",
      position: moved[id] ?? { x: POS[id][0], y: POS[id][1] },
      data: data[id],
      hidden: !vis[id],
      selected: id === sel,
    }));
    return [...z, ...t];
  }, [data, vis, sel, moved]);

  const onNodesChange = useCallback((changes: NodeChange<AnyNode>[]) => {
    for (const c of changes)
      if (c.type === "position" && c.position)
        setMoved((p) => ({ ...p, [c.id]: c.position as { x: number; y: number } }));
  }, []);

  // growth animation
  useEffect(() => {
    if (!playing) return;
    let v = dauToSlider(inp.dau);
    if (v >= 995) v = 0;
    const id = setInterval(() => {
      v += 6;
      if (v >= 1000) {
        v = 1000;
        setPlaying(false);
      }
      setInp((p) => ({ ...p, dau: sliderToDau(v) }));
    }, 120);
    return () => clearInterval(id);
    // restart only when play is toggled
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const stage = STAGES[m.stage];
  const sat = m.backend.sat || m.celery.sat || m.pg.sat;
  const bpB = ms.find((o) => o.name === "Backend vertical breakpoint");
  const note =
    inp.strategy === "vertical"
      ? sat
        ? "Vertical only has hit its ceiling: at least one tier is saturated and cannot grow further."
        : bpB
          ? `Vertical only works until about ${fN(bpB.dau)} users, then the backend cannot grow.`
          : "Vertical only still fits."
      : `Horizontal: ${m.backend.pods} backend pods and ${m.celery.pods} Celery pods. ${m.conns > 300 ? "Connection count is high, so PgBouncer is required." : "Connection count is still manageable."}`;
  const sd = data[sel] ?? data.backend;
  const detail = DETAILS[sel] ?? DETAILS.backend;

  const pr = m.perReq;
  const parts: [string, number, string][] = [
    ["Ingress", pr.ingress, "var(--muted)"],
    ["Backend", pr.backend, "var(--purple)"],
    ["PgBouncer", pr.pgbouncer, "var(--sl-warn)"],
    ["Postgres", pr.postgres, "var(--sl-bad)"],
    ["Redis", pr.redis, "var(--sl-cyan)"],
    ["Celery (share)", pr.celery, "var(--sl-ok)"],
  ];
  const prTot = parts.reduce((a, p) => a + p[1], 0);
  const tiers: [string, number][] = [
    ["Ingress", m.d.ingress / TARGET],
    ["Frontend", m.d.front / TARGET],
    ["Backend", m.d.backend / TARGET],
    ["Celery", m.d.celery / TARGET],
    ["PgBouncer", m.d.pgb / TARGET],
    ["Postgres", m.d.pg / DB_TARGET],
  ];
  const tmax = Math.max(...tiers.map((t) => t[1]), 0.01);

  // breakpoint chart data: required vCPU per tier across 100 to 10M users
  const chart = useMemo(() => {
    const rows = [];
    for (let k = 0; k <= 120; k++) {
      const dau = 100 * Math.pow(10, (5 * k) / 120);
      const mm = model({ ...inp, dau });
      rows.push({
        dau,
        backend: Math.max(0.1, mm.d.backend / TARGET),
        celery: Math.max(0.1, mm.d.celery / TARGET),
        postgres: Math.max(0.1, mm.d.pg / DB_TARGET),
      });
    }
    return rows;
  }, [inp]);

  const pickStage = (k: number) => {
    setPlaying(false);
    set("dau", Math.round((STAGES[k].rps * 86400) / (inp.rpu * inp.peak)));
  };

  return (
    <div>
      <div
        id="graph"
        className="sl-stages sl-mt"
        role="group"
        aria-label="Scale stage. Click one to jump to it."
      >
        {STAGES.map((s, k) => (
          <button
            key={s.n}
            type="button"
            className={`sl-stage${k === m.stage ? " on" : ""}`}
            aria-pressed={k === m.stage}
            onClick={() => pickStage(k)}
          >
            <span className="no">STAGE {k}</span>
            <b>{s.n}</b>
            <small>
              {s.r} · {s.t}
            </small>
          </button>
        ))}
      </div>

      <div className="sl-main sl-mt">
        <div className="sl-ctl sl-sticky">
          <div className="sl-card sl-ctl">
            <div>
              <label htmlFor="aks-dau">
                Daily active users<span className="v">{fN(inp.dau)}</span>
              </label>
              <input
                id="aks-dau"
                type="range"
                min={0}
                max={1000}
                value={dauToSlider(inp.dau)}
                onChange={(e) => {
                  setPlaying(false);
                  set("dau", sliderToDau(+e.target.value));
                }}
              />
            </div>
            <div className="sl-row">
              {[1e3, 1e4, 1e5, 1e6, 5e6].map((v) => (
                <button
                  key={v}
                  type="button"
                  className="sl-btn"
                  onClick={() => {
                    setPlaying(false);
                    set("dau", v);
                  }}
                >
                  {fN(v)}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="sl-btn primary"
              onClick={() => {
                if (!playing && inp.dau >= 9.9e6) set("dau", 100);
                setPlaying((p) => !p);
              }}
            >
              {playing ? "Pause growth" : "Play growth 0 → 10M"}
            </button>
            <div>
              <label htmlFor="aks-strat">Scaling strategy</label>
              <select
                id="aks-strat"
                value={inp.strategy}
                onChange={(e) => set("strategy", e.target.value as Inputs["strategy"])}
              >
                <option value="horizontal">Horizontal: HPA, KEDA, replicas</option>
                <option value="vertical">Vertical only: bigger pods</option>
              </select>
            </div>
            {inp.strategy === "horizontal" && (
              <div>
                <label htmlFor="aks-ps">Pod size (vCPU request)</label>
                <select
                  id="aks-ps"
                  value={inp.podSize}
                  onChange={(e) => set("podSize", +e.target.value)}
                >
                  {[1, 2, 4].map((v) => (
                    <option key={v} value={v}>
                      {v} vCPU
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label htmlFor="aks-mv">Largest pod you are willing to run</label>
              <select
                id="aks-mv"
                value={inp.maxVert}
                onChange={(e) => set("maxVert", +e.target.value)}
              >
                {[4, 8, 16, 32].map((v) => (
                  <option key={v} value={v}>
                    {v} vCPU
                  </option>
                ))}
              </select>
            </div>
            <label className="sl-check">
              <input
                type="checkbox"
                checked={inp.ha}
                onChange={(e) => set("ha", e.target.checked)}
              />
              High availability: at least 2 pods per tier
            </label>
          </div>
          <details className="sl-card">
            <summary style={{ cursor: "pointer", fontWeight: 700 }}>
              Traffic and cost assumptions
            </summary>
            <div className="sl-ctl sl-mt">
              <Slider
                id="a-rpu"
                label="Requests per user per day"
                v={inp.rpu}
                min={10}
                max={1000}
                step={10}
                on={(v) => set("rpu", v)}
              />
              <Slider
                id="a-pk"
                label="Peak ÷ average traffic"
                v={inp.peak}
                min={1}
                max={20}
                on={(v) => set("peak", v)}
                suffix="×"
              />
              <Slider
                id="a-cm"
                label="Backend CPU ms per request"
                v={inp.cpuMs}
                min={1}
                max={60}
                on={(v) => set("cpuMs", v)}
              />
              <Slider
                id="a-ht"
                label="Cache hit rate"
                v={inp.hit}
                min={0}
                max={95}
                on={(v) => set("hit", v)}
                suffix="%"
              />
              <Slider
                id="a-qp"
                label="SQL queries per uncached request"
                v={inp.qpr}
                min={1}
                max={20}
                on={(v) => set("qpr", v)}
              />
              <Slider
                id="a-dm"
                label="Postgres CPU ms per query"
                v={inp.dbMs}
                min={0.2}
                max={10}
                step={0.1}
                on={(v) => set("dbMs", v)}
              />
              <Slider
                id="a-tp"
                label="Requests that start a Celery task"
                v={inp.taskPct}
                min={0}
                max={50}
                on={(v) => set("taskPct", v)}
                suffix="%"
              />
              <Slider
                id="a-tm"
                label="CPU ms per Celery task"
                v={inp.taskMs}
                min={10}
                max={5000}
                step={10}
                on={(v) => set("taskMs", v)}
              />
              <label className="sl-check">
                <input
                  type="checkbox"
                  checked={inp.ssr}
                  onChange={(e) => set("ssr", e.target.checked)}
                />
                Frontend renders on the server (SSR)
              </label>
              <button type="button" className="sl-btn" onClick={() => setInp(DEFAULTS)}>
                Reset all
              </button>
            </div>
          </details>
        </div>

        <div className="sl-grid" style={{ minWidth: 0 }}>
          <div className={`sl-flow ${big ? "huge" : "tall"}`} aria-label="AKS architecture graph">
            {narrow && <div className="sl-hint">Drag to pan, pinch to zoom, tap a tier</div>}
            <div className="sl-tools">
              <button type="button" className="sl-btn" onClick={() => setBig((b) => !b)}>
                {big ? "Shrink" : "Expand"}
              </button>
            </div>
            <div className="sl-legend">
              <div>
                <span>
                  <i className="sq" style={{ borderColor: "var(--sl-ok)" }} />
                  under 80% CPU
                </span>
                <span>
                  <i className="sq" style={{ borderColor: "var(--sl-warn)" }} />
                  80–95%
                </span>
                <span>
                  <i className="sq" style={{ borderColor: "var(--sl-bad)" }} />
                  saturated
                </span>
              </div>
              <div>
                <span>
                  <i style={{ background: "var(--purple)" }} />
                  HTTP
                </span>
                <span>
                  <i style={{ background: "var(--sl-bad)" }} />
                  SQL
                </span>
                <span>
                  <i style={{ background: "var(--sl-ok)" }} />
                  tasks
                </span>
                <span>
                  <i style={{ background: "var(--sl-warn)" }} />
                  cache
                </span>
                <span>squares = pods</span>
              </div>
            </div>
            <ReactFlow
              key={`${sig}-${big}-${narrow}`}
              nodes={nodes}
              edges={edges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onNodeClick={(_, n) => {
                if (n.type === "tier") setSel(n.id);
              }}
              fitView={!narrow}
              fitViewOptions={{ padding: 0.03 }}
              defaultViewport={narrow ? { x: 8, y: 8, zoom: 0.6 } : undefined}
              minZoom={0.2}
              maxZoom={1.5}
              nodesConnectable={false}
              zoomOnScroll={false}
              preventScrolling={false}
            >
              <Background gap={24} color="var(--line)" />
              <Controls showInteractive={false} position="bottom-right" />
            </ReactFlow>
          </div>

          <div className="sl-row" style={{ alignItems: "stretch" }}>
            <Big v={fN(m.rps)} l="requests per second at peak" />
            <Big v={`${fC(m.nodes.total)} vCPU`} l="requested on AKS (app pods)" />
            <Big v={`${m.nodes.count} × ${m.nodes.size}`} l="user-pool nodes (vCPU each)" />
            <Big v={fN(m.conns)} l="app → database connections" />
          </div>

          <div className="sl-card">
            <h3>
              You are here: {stage.n} · {stage.t}
            </h3>
            <p>{stage.d}</p>
            <p>
              <b>Scaling lever: </b>
              {stage.lever}
            </p>
            <div className={`sl-callout${sat ? " bad" : ""}`}>
              <p>{note}</p>
            </div>
          </div>

          <div className="sl-card">
            <div className="sl-row" style={{ justifyContent: "space-between" }}>
              <h3>Selected: {sd.title}</h3>
              {sd.util != null && !sd.plain && (
                <span className={`sl-pill ${sd.util > 0.95 ? "bad" : sd.util > 0.8 ? "warn" : ""}`}>
                  {(sd.util * 100).toFixed(0)}% CPU
                </span>
              )}
            </div>
            <p>{detail.role}</p>
            <p>
              <b>How to scale it: </b>
              {detail.lever}
            </p>
          </div>
        </div>
      </div>

      <section id="breakpoint" className="sl-sec">
        <span className="sl-kicker">The vertical breakpoint</span>
        <h2>CPU needed against users, and where each ceiling falls</h2>
        <p className="sl-sub">
          Each line is the vCPU you must provision, at 65% target use (60% for the database). The
          dashed lines are the biggest instance you would run. Where a line crosses a dashed line,
          vertical scaling stops. Numbers match the milestones below. The dark line is your current
          user count.
        </p>
        <div className="sl-card sl-mt">
          <div
            className="sl-chart tall"
            role="img"
            aria-label="Required vCPU for backend, Celery and Postgres against users, with vertical ceilings and milestone markers"
          >
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chart} margin={{ top: 24, right: 16, bottom: 4, left: 0 }}>
                <CartesianGrid stroke="var(--line)" />
                <XAxis
                  dataKey="dau"
                  type="number"
                  scale="log"
                  domain={[100, 10_000_000]}
                  ticks={[100, 1e3, 1e4, 1e5, 1e6, 1e7]}
                  tickFormatter={(v: number) => fN(v)}
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted)"
                  allowDataOverflow
                />
                <YAxis
                  type="number"
                  scale="log"
                  domain={[0.1, 2000]}
                  ticks={[0.1, 1, 10, 100, 1000]}
                  tickFormatter={(v: number) => String(v)}
                  tick={{ fontSize: 11 }}
                  stroke="var(--muted)"
                  allowDataOverflow
                  width={44}
                  label={{
                    value: "vCPU (log)",
                    angle: -90,
                    position: "insideLeft",
                    fontSize: 11,
                    fill: "var(--muted)",
                    offset: 14,
                  }}
                />
                <Tooltip
                  formatter={(v, n) => [`${fC(Number(v))} vCPU`, String(n)]}
                  labelFormatter={(l) => `${fN(Number(l))} users`}
                />
                <ReferenceLine
                  y={inp.maxVert}
                  stroke="var(--purple)"
                  strokeDasharray="6 4"
                  label={{
                    value: `pod ceiling ${inp.maxVert} vCPU`,
                    fontSize: 11,
                    fill: "var(--purple)",
                    position: "insideBottomLeft",
                  }}
                />
                <ReferenceLine
                  y={96}
                  stroke="var(--sl-bad)"
                  strokeDasharray="6 4"
                  label={{
                    value: "largest database 96 vCPU",
                    fontSize: 11,
                    fill: "var(--sl-bad)",
                    position: "insideBottomLeft",
                  }}
                />
                {ms.map((o, k) => (
                  <ReferenceLine
                    key={o.name}
                    x={o.dau}
                    stroke="var(--muted)"
                    strokeOpacity={0.4}
                    label={{
                      value: String(k + 1),
                      position: "top",
                      fontSize: 11,
                      fill: "var(--ink)",
                    }}
                  />
                ))}
                <ReferenceLine x={Math.max(100, inp.dau)} stroke="var(--ink)" strokeWidth={2} />
                <Line
                  dataKey="backend"
                  name="backend"
                  stroke="var(--purple)"
                  dot={false}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="celery"
                  name="celery"
                  stroke="var(--sl-ok)"
                  dot={false}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
                <Line
                  dataKey="postgres"
                  name="postgres"
                  stroke="var(--sl-bad)"
                  dot={false}
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
          <div className="sl-keys" style={{ marginTop: 8 }}>
            <span>
              <i style={{ background: "var(--purple)" }} />
              backend
            </span>
            <span>
              <i style={{ background: "var(--sl-ok)" }} />
              celery
            </span>
            <span>
              <i style={{ background: "var(--sl-bad)" }} />
              postgres
            </span>
          </div>
        </div>
      </section>

      <section id="milestones" className="sl-sec">
        <span className="sl-kicker">Milestones</span>
        <h2>What to change, in order, as users grow</h2>
        <ol className="sl-ms sl-mt">
          {ms.map((o, k) => (
            <li key={o.name} className={o.dau <= inp.dau ? "past" : ""}>
              <span className="n">{k + 1}</span>
              <div>
                <b>{o.name}</b>
                <div style={{ color: "var(--muted)" }}>
                  Trigger: {o.why}. Tier: {o.tier}.
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div className="num">≈ {fN(o.dau)} users</div>
                <div className="num" style={{ color: "var(--muted)", fontSize: 12 }}>
                  {fN((o.dau * inp.rpu * inp.peak) / 86400)} req/s
                </div>
                <button
                  type="button"
                  className="sl-btn"
                  style={{ marginTop: 4, padding: "3px 9px" }}
                  onClick={() => {
                    setPlaying(false);
                    set("dau", Math.round(o.dau));
                  }}
                >
                  Jump
                </button>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="cpu" className="sl-sec">
        <span className="sl-kicker">End to end CPU</span>
        <h2>Where the cores go at {fN(inp.dau)} users</h2>
        <div className="sl-grid sl-g2 sl-mt">
          <div className="sl-card">
            <h3>vCPU needed per tier</h3>
            <div className="sl-hbar sl-mt">
              {tiers.map((t) => (
                <Row key={t[0]} name={t[0]} v={t[1]} max={tmax} />
              ))}
            </div>
            <p>Includes headroom. Postgres vCPU is for the whole database, replicas included.</p>
          </div>
          <div className="sl-card">
            <h3>CPU milliseconds for one average request, whole stack</h3>
            <div className="sl-stack">
              {parts.map((p) => (
                <div
                  key={p[0]}
                  title={`${p[0]}: ${p[1].toFixed(2)} ms`}
                  style={{ flex: `${Math.max(p[1], 0.001)} 1 0`, background: p[2] }}
                />
              ))}
            </div>
            <div className="sl-keys">
              {parts.map((p) => (
                <span key={p[0]}>
                  <i style={{ background: p[2] }} />
                  {p[0]} {p[1].toFixed(2)} ms
                </span>
              ))}
            </div>
            <p>
              Total ≈ <b className="num">{prTot.toFixed(1)} ms</b>. Multiply by requests per second
              to get busy cores. Cutting this number with caching, fewer queries and cheaper
              serialisation is the cheapest way to scale at every stage.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

function Row({ name, v, max }: { name: string; v: number; max: number }) {
  return (
    <>
      <div>{name}</div>
      <div className="t">
        <i style={{ width: `${Math.max(0.5, (v / max) * 100)}%` }} />
      </div>
      <div className="num">{fC(v)} vCPU</div>
    </>
  );
}
function Big({ v, l }: { v: string; l: string }) {
  return (
    <div className="sl-big">
      <b>{v}</b>
      <span>{l}</span>
    </div>
  );
}
function Slider({
  id,
  label,
  v,
  min,
  max,
  step = 1,
  on,
  suffix = "",
}: {
  id: string;
  label: string;
  v: number;
  min: number;
  max: number;
  step?: number;
  on: (n: number) => void;
  suffix?: string;
}) {
  return (
    <div>
      <label htmlFor={id}>
        {label}
        <span className="v">
          {v}
          {suffix}
        </span>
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
