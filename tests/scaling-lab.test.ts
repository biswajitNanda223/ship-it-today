import assert from "node:assert/strict";
import test from "node:test";
import { ceiling, Simulation, type SimConfig } from "../app/scaling-lab/engine";

const base: SimConfig = { mode: "loop", cores: 4, procs: 1, rps: 100, cpuMs: 5, ioMs: 50 };
const run = (c: Partial<SimConfig>, seconds = 20) => {
  const s = new Simulation({ ...base, ...c });
  s.advance(seconds * 1000);
  return { s, stats: s.stats(5000) };
};
const near = (a: number, b: number, tol: number, msg: string) =>
  assert.ok(Math.abs(a - b) <= b * tol, `${msg}: ${a} vs ${b} (±${tol * 100}%)`);

test("same seed, same result", () => {
  const a = run({ rps: 150 }).stats;
  const b = run({ rps: 150 }).stats;
  assert.deepEqual(a, b);
});

test("every arrival is either finished, still in the system or dropped", () => {
  const { s } = run({ rps: 400 });
  assert.equal(s.arrived, s.completed + s.inSystem + s.dropped);
});

test("below its ceiling a loop serves the whole load at about the unloaded latency", () => {
  const { stats } = run({ rps: 100 });
  near(stats.throughput, 100, 0.1, "throughput");
  near(stats.p50, 55, 0.2, "p50 is CPU + I/O");
  assert.ok(stats.p95 < 55 * 2.5);
});

test("above its ceiling throughput flattens at 1000 / cpuMs and the backlog grows", () => {
  const { s, stats } = run({ rps: 400 });
  assert.equal(ceiling({ ...base }), 200);
  near(stats.throughput, 200, 0.08, "throughput at ceiling");
  assert.ok(s.backlog() > 500, "requests pile up");
  assert.ok(s.utilisation() > 0.2 && s.utilisation() < 0.3, "one core of four is busy");
});

test("a blocking call collapses capacity to 1000 / (cpu + io) and leaves the cores idle", () => {
  const { s, stats } = run({ mode: "blockio", rps: 100 });
  near(ceiling({ ...base, mode: "blockio" }), 1000 / 55, 0.001, "ceiling");
  near(stats.throughput, 1000 / 55, 0.1, "throughput");
  assert.ok(s.utilisation() < 0.1, "cores are mostly idle while the loop is frozen");
});

test("more processes scale throughput until they run out of cores", () => {
  const one = run({ rps: 2000, procs: 1 }).stats.throughput;
  const four = run({ rps: 2000, procs: 4 }).stats.throughput;
  const twelve = run({ rps: 2000, procs: 12 }).stats.throughput;
  near(four, one * 4, 0.1, "4 procs on 4 cores");
  near(twelve, four, 0.1, "12 procs on 4 cores add nothing");
});

test("threads under the GIL match a single loop for CPU-bound work", () => {
  const cpuBound = { cpuMs: 40, ioMs: 5, rps: 100 };
  const loop = run({ ...cpuBound, mode: "loop" }).stats.throughput;
  const threads = run({ ...cpuBound, mode: "threads" }).stats.throughput;
  near(threads, loop, 0.1, "GIL caps CPU work to one core");
  near(loop, 25, 0.1, "1000 / 40");
});

test("threads overlap blocking I/O up to the pool size", () => {
  const cfg = { mode: "threads" as const, cpuMs: 5, ioMs: 200, rps: 150 };
  near(ceiling({ ...base, ...cfg }), (40 * 1000) / 205, 0.001, "40 threads / 205 ms");
  near(run(cfg).stats.throughput, 150, 0.1, "40 threads cover 150 req/s of 205 ms work");
  const capped = run({ ...cfg, rps: 400 }).stats.throughput;
  const bound = (40 * 1000) / 205;
  assert.ok(
    capped <= bound * 1.03 && capped >= bound * 0.8,
    `beyond that the thread pool is the limit: ${capped} vs bound ${bound}`,
  );
});

test("offloading CPU to a pool of workers uses every core", () => {
  const heavy = { cpuMs: 40, ioMs: 5, rps: 200 };
  const loop = run({ ...heavy, mode: "loop" }).stats.throughput;
  const pool = run({ ...heavy, mode: "pool" }).stats.throughput;
  near(pool, 100, 0.1, "4 cores / 40 ms");
  assert.ok(pool > loop * 3.5);
});

test("changing the load keeps the running system", () => {
  const s = new Simulation(base);
  s.advance(5000);
  s.setLoad({ rps: 20 });
  s.advance(15000);
  near(s.stats(5000).throughput, 20, 0.2, "throughput follows the new load");
});

import {
  DEFAULTS,
  milestones,
  model,
  requestsPerSecond,
  sliderToDau,
  stageOf,
  dauToSlider,
} from "../app/scaling-lab/capacity";

test("requests per second follows users, requests per user and the peak factor", () => {
  const rps = requestsPerSecond({ dau: 1_000_000, rpu: 100, peak: 5 });
  near(rps, 5787, 0.001, "1M users at 100 req/day, peak x5");
  assert.equal(stageOf(rps), 3);
  assert.equal(stageOf(2), 0);
  assert.equal(stageOf(20000), 4);
});

test("capacity grows with users and the backend always keeps its HA pair", () => {
  const small = model({ ...DEFAULTS, dau: 1000 });
  const big = model({ ...DEFAULTS, dau: 1_000_000 });
  assert.equal(small.backend.pods, 2);
  assert.ok(big.backend.pods > 40);
  assert.ok(big.backend.prov > small.backend.prov);
  assert.ok(big.pg.size >= small.pg.size);
});

test("autoscaled tiers stay under the target utilisation", () => {
  for (const dau of [5_000, 80_000, 700_000, 4_000_000]) {
    const m = model({ ...DEFAULTS, dau });
    assert.ok(m.backend.util <= 0.65 + 1e-9, `backend util at ${dau}: ${m.backend.util}`);
    assert.ok(m.celery.util <= 0.65 + 1e-9);
  }
});

test("vertical only saturates once one pod cannot grow any further", () => {
  const v = { ...DEFAULTS, strategy: "vertical" as const, maxVert: 8 };
  assert.equal(model({ ...v, dau: 20_000 }).backend.sat, false);
  const m = model({ ...v, dau: 2_000_000 });
  assert.equal(m.backend.sat, true);
  assert.equal(m.backend.size, 8);
});

test("the backend vertical breakpoint is where the needed vCPU first exceeds the ceiling", () => {
  const ms = milestones(DEFAULTS);
  const bp = ms.find((x) => x.name === "Backend vertical breakpoint");
  assert.ok(bp);
  const before = model({ ...DEFAULTS, dau: bp.dau * 0.9 });
  const after = model({ ...DEFAULTS, dau: bp.dau * 1.05 });
  assert.ok(before.d.backend / 0.65 <= 8 * 1.001);
  assert.ok(after.d.backend / 0.65 > 8);
  assert.deepEqual(
    ms.map((x) => x.dau),
    [...ms.map((x) => x.dau)].sort((a, b) => a - b),
    "sorted by users",
  );
});

test("more pods means more database connections, and PgBouncer becomes necessary", () => {
  const m = model({ ...DEFAULTS, dau: 5_000_000 });
  assert.ok(m.conns > 300);
  assert.equal(m.showPgb, true);
});

test("the user slider maps both ways", () => {
  assert.equal(sliderToDau(0), 100);
  assert.equal(sliderToDau(1000), 10_000_000);
  assert.equal(dauToSlider(sliderToDau(600)), 600);
});
