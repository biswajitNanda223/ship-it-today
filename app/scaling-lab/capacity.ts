/**
 * Capacity model for a FastAPI + React + Celery service on AKS, from zero to millions of users.
 * Pure functions: users -> requests per second -> CPU per tier -> pods, nodes and connections.
 * Illustrative, not a benchmark: replace the inputs with numbers measured from your own service.
 */
export const TARGET = 0.65; // CPU utilisation autoscalers aim for
export const DB_TARGET = 0.6;
const SIZES = [1, 2, 4, 8, 16, 32, 64];
const DB_SIZES = [2, 4, 8, 16, 32, 64, 96];

export interface Inputs {
  dau: number;
  rpu: number; // requests per user per day
  peak: number; // peak / average
  cpuMs: number; // backend CPU per request
  hit: number; // cache hit rate, percent
  taskPct: number; // percent of requests that start a Celery task
  taskMs: number; // CPU per task
  dbMs: number; // Postgres CPU per query
  qpr: number; // queries per uncached request
  ssr: boolean;
  strategy: "horizontal" | "vertical";
  podSize: number;
  maxVert: number;
  ha: boolean;
}

export const DEFAULTS: Inputs = {
  dau: 150000,
  rpu: 100,
  peak: 5,
  cpuMs: 8,
  hit: 50,
  taskPct: 5,
  taskMs: 200,
  dbMs: 1.5,
  qpr: 3,
  ssr: false,
  strategy: "horizontal",
  podSize: 1,
  maxVert: 8,
  ha: true,
};

export interface Tier {
  pods: number;
  size: number;
  prov: number;
  demand: number;
  util: number;
  sat: boolean;
}

function pick(arr: number[], need: number, max: number) {
  for (const s of arr) if (s >= need && s <= max) return s;
  return Math.min(max, arr[arr.length - 1]);
}

export function tier(demand: number, i: Inputs, alwaysHorizontal: boolean): Tier {
  let size: number;
  let pods: number;
  if (i.strategy === "vertical" && !alwaysHorizontal) {
    pods = i.ha ? 2 : 1;
    size = pick(SIZES, demand / pods / TARGET, i.maxVert);
  } else {
    size = alwaysHorizontal ? 1 : i.podSize;
    pods = Math.max(i.ha ? 2 : 1, Math.ceil(demand / TARGET / size));
  }
  const prov = pods * size;
  const util = demand / prov;
  return { pods, size, prov, demand, util, sat: util > 0.95 };
}

export function requestsPerSecond(i: Pick<Inputs, "dau" | "rpu" | "peak">) {
  return ((i.dau * i.rpu) / 86400) * i.peak;
}

export function stageOf(rps: number) {
  return rps < 6 ? 0 : rps < 60 ? 1 : rps < 600 ? 2 : rps < 6000 ? 3 : 4;
}

export function model(i: Inputs) {
  const rps = requestsPerSecond(i);
  const stage = stageOf(rps);
  const hit = i.hit / 100;
  const eff = i.cpuMs * (1 - 0.4 * hit); // a cache hit skips the ORM and query work
  const tasks = (rps * i.taskPct) / 100;
  const sqlReq = rps * (1 - hit) * i.qpr;
  const sqlTask = tasks * 5;
  const sql = sqlReq + sqlTask;
  const d = {
    ingress: (rps * 0.12) / 1000,
    front: (i.ssr ? rps * 0.1 * 18 : rps * 0.1 * 0.05) / 1000,
    backend: (rps * eff) / 1000,
    celery: (tasks * i.taskMs) / 1000,
    pgb: (sql * 0.02) / 1000,
    pg: (sql * i.dbMs) / 1000,
  };
  const cacheOps = rps * 2;
  const brokerOps = tasks * 6;
  const ingress = tier(d.ingress, i, true);
  const front = tier(d.front, i, true);
  const backend = tier(d.backend, i, false);
  const celery = tier(d.celery, i, false);
  const pgb = tier(d.pgb, i, true);

  const need = d.pg / DB_TARGET;
  let pgDemand = d.pg;
  let replicas = 0;
  if (i.strategy === "horizontal" && need > 16) {
    replicas = Math.ceil((need * 0.85) / 16);
    pgDemand = d.pg * 0.15;
  }
  const pgSize = pick(DB_SIZES, pgDemand / DB_TARGET, 96);
  const pg = {
    need,
    replicas,
    demand: pgDemand,
    size: pgSize,
    util: pgDemand / pgSize,
    sat: pgDemand / pgSize > 0.95,
    replicaUtil: replicas ? (d.pg * 0.85) / (replicas * 16) : 0,
  };

  const shards = Math.max(1, Math.ceil(cacheOps / 80000));
  const cache = { shards, util: cacheOps / (shards * 100000) };
  const kind =
    brokerOps < 40000
      ? "Redis"
      : brokerOps < 200000
        ? "RabbitMQ cluster"
        : "Sharded RabbitMQ / Service Bus";
  const cap =
    kind === "Redis"
      ? 50000
      : kind === "RabbitMQ cluster"
        ? 200000
        : 200000 * Math.ceil(brokerOps / 160000);
  const broker = {
    kind,
    ops: brokerOps,
    util: stage < 2 ? (brokerOps + cacheOps) / 100000 : brokerOps / cap,
  };

  const conns = backend.pods * backend.size * 5 + celery.pods * celery.size * 2;
  const showPgb = stage >= 2 || conns > 300;
  const total = backend.prov + celery.prov + ingress.prov + front.prov + (showPgb ? pgb.prov : 0);
  const maxPod = Math.max(backend.size, celery.size);
  let nodeSize = 4;
  for (const s of [4, 8, 16, 32, 64]) {
    nodeSize = s;
    if (s >= Math.max(maxPod / 0.85, total > 16 ? 8 : 4)) break;
  }
  const nodes = {
    size: nodeSize,
    count: Math.max(i.ha ? 3 : 1, Math.ceil(total / (nodeSize * 0.85))),
    total,
  };

  const perReq = {
    ingress: 0.12,
    backend: eff,
    pgbouncer: (sql / Math.max(rps, 1e-9)) * 0.02,
    postgres: (sql / Math.max(rps, 1e-9)) * i.dbMs,
    redis: 0.02,
    celery: (i.taskPct / 100) * i.taskMs,
  };
  return {
    rps,
    stage,
    eff,
    tasks,
    sql,
    sqlReq,
    sqlTask,
    d,
    cacheOps,
    brokerOps,
    ingress,
    front,
    backend,
    celery,
    pgb,
    pg,
    cache,
    broker,
    conns,
    showPgb,
    nodes,
    perReq,
  };
}
export type Model = ReturnType<typeof model>;

export interface Milestone {
  name: string;
  why: string;
  tier: string;
  dau: number;
}

/** The user count at which each change becomes necessary, found by scanning 100 to 10 million users. */
export function milestones(i: Inputs): Milestone[] {
  const defs: [string, string, (m: Model) => boolean, string][] = [
    [
      "HPA starts to pay off",
      "backend needs more than the 2 pods you keep for HA",
      (m) => m.d.backend / TARGET > 2,
      "Backend",
    ],
    [
      "Add Redis cache and PgBouncer",
      "Postgres needs more than 4 vCPU",
      (m) => m.d.pg / DB_TARGET > 4,
      "Postgres",
    ],
    [
      "Backend vertical breakpoint",
      `one backend instance would need more than ${i.maxVert} vCPU`,
      (m) => m.d.backend / TARGET > i.maxVert,
      "Backend",
    ],
    [
      "Use KEDA for Celery",
      "workers need more than 2 vCPU, so queue length is the better signal",
      (m) => m.d.celery / TARGET > 2,
      "Celery",
    ],
    [
      "Celery vertical breakpoint",
      `one worker pod would need more than ${i.maxVert} vCPU`,
      (m) => m.d.celery / TARGET > i.maxVert,
      "Celery",
    ],
    [
      "Connections need PgBouncer",
      "more than 300 client connections open to Postgres",
      (m) => m.conns > 300,
      "Postgres",
    ],
    [
      "Postgres: add read replicas",
      "primary would need more than 16 vCPU",
      (m) => m.d.pg / DB_TARGET > 16,
      "Postgres",
    ],
    [
      "Broker outgrows Redis",
      "over 40K broker operations per second",
      (m) => m.brokerOps > 40000,
      "Broker",
    ],
    [
      "Cache needs sharding",
      "over 80K cache operations per second",
      (m) => m.cacheOps > 80000,
      "Cache",
    ],
    [
      "Postgres: partition or shard",
      "even with replicas the write path passes 96 vCPU",
      (m) => (m.d.pg * 0.15) / DB_TARGET > 96 || m.d.pg / DB_TARGET > 400,
      "Postgres",
    ],
  ];
  const out: Milestone[] = [];
  for (const [name, why, test, t] of defs) {
    for (let k = 0; k <= 400; k++) {
      const dau = 100 * Math.pow(10, (5 * k) / 400);
      if (test(model({ ...i, dau }))) {
        out.push({ name, why, tier: t, dau });
        break;
      }
    }
  }
  return out.sort((a, b) => a.dau - b.dau);
}

export const STAGES = [
  {
    n: "0 – 1K users",
    r: "under 6 req/s",
    t: "Ship it",
    rps: 2,
    d: "One pod each: backend, frontend, Celery worker, Redis for both cache and broker. Managed Postgres at 2 vCPU. Add readiness probes and CPU requests, nothing else. One 1 vCPU pod serves roughly 100 to 150 req/s at 8 ms CPU, so you are nowhere near any limit.",
    lever: "Vertical. Resize the pod or the database SKU. No autoscaler needed.",
  },
  {
    n: "1K – 10K users",
    r: "6 – 60 req/s",
    t: "Make it safe",
    rps: 20,
    d: "Still one core of work, but run two backend pods in different zones so deploys and node upgrades cause no downtime. Put the React build on a CDN. Add a Redis cache for hot reads.",
    lever:
      "Mostly vertical for CPU. Horizontal for availability, which has nothing to do with load.",
  },
  {
    n: "10K – 100K users",
    r: "60 – 600 req/s",
    t: "Go horizontal",
    rps: 200,
    d: "A single 8 vCPU pod is now a poor idea. Add HPA on CPU, PgBouncer in front of Postgres, separate Redis for cache and the broker, Front Door with WAF, and one Celery queue per workload type.",
    lever: "Backend and workers horizontal. Database still vertical, plus PgBouncer.",
  },
  {
    n: "100K – 1M users",
    r: "600 – 6K req/s",
    t: "Scale the system",
    rps: 2000,
    d: "KEDA scales Celery by queue length. Separate node pools for API and workers (spot for batch queues), cluster autoscaler, three zones, read replicas, RabbitMQ or Service Bus for tasks. Load test and set rate limits.",
    lever: "Horizontal everywhere stateless. Database adds replicas and caching.",
  },
  {
    n: "1M+ users",
    r: "over 6K req/s",
    t: "Split the state",
    rps: 20000,
    d: "Write load outgrows one primary: partition or shard Postgres, move heavy work to an event stream, split hot services out of the monolith, add a second region behind Front Door. Treat each region as a cell.",
    lever: "Horizontal including data. This is where architecture, not hardware, decides.",
  },
] as const;

export const sliderToDau = (v: number) => Math.round(100 * Math.pow(10, (5 * v) / 1000));
export const dauToSlider = (d: number) =>
  Math.round((Math.log10(Math.max(100, d) / 100) / 5) * 1000);
