/**
 * A small discrete-time model of one backend service, stepped 1 ms at a time.
 *
 * Each request needs some CPU, then some I/O wait, then some more CPU. How those phases are scheduled depends on
 * the execution model:
 *   loop     one event loop per process. CPU work runs one handler at a time, I/O waits overlap freely.
 *   blockio  like loop, but the handler holds the loop while it waits for I/O (a blocking call inside async code).
 *   threads  a thread pool per process (FastAPI plain `def`). Threads overlap I/O, but the GIL lets one thread run
 *            Python at a time, so all CPU work in a process shares a single core of capacity.
 *   pool     an event loop that offloads CPU work to as many workers as there are cores (worker_threads, process pool).
 *
 * When more runnable CPU work exists than cores, every runnable unit gets an equal share of the cores.
 * Pure TypeScript with a seeded random source, so it is deterministic and unit-tested.
 */
export type Mode = "loop" | "blockio" | "threads" | "pool";

export interface SimConfig {
  mode: Mode;
  cores: number;
  procs: number;
  rps: number;
  cpuMs: number;
  ioMs: number;
  /** thread pool size per process (threads mode) */
  threads?: number;
  seed?: number;
}

interface Req {
  t0: number;
  pre: number;
  post: number;
  io: number;
  phase: 0 | 1 | 2;
  rem: number;
  held: boolean;
}

interface Proc {
  ready: Req[];
  running: Req[];
  io: Req[];
  admit: Req[];
  active: number;
}

export interface ProcSnapshot {
  queue: number;
  running: number;
  waitingIo: number;
  blocked: boolean;
  active: number;
}

export interface Stats {
  throughput: number;
  p50: number;
  p95: number;
  p99: number;
  samples: number;
}

/** mulberry32: tiny seeded generator so runs are repeatable */
function rngFrom(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const MAX_IN_SYSTEM = 6000;
export const THREADS = 40;

/** An upper bound on requests per second for this configuration. Real throughput lands at or a little under it. */
export function ceiling(c: SimConfig): number {
  const threads = c.threads ?? THREADS;
  const total = c.cpuMs + c.ioMs;
  const cpuCap =
    c.mode === "pool" ? (c.cores * 1000) / c.cpuMs : (Math.min(c.procs, c.cores) * 1000) / c.cpuMs;
  if (c.mode === "blockio") return Math.min(cpuCap, (c.procs * 1000) / total);
  if (c.mode === "threads") return Math.min(cpuCap, (c.procs * threads * 1000) / total);
  return cpuCap;
}

export class Simulation {
  t = 0;
  arrived = 0;
  completed = 0;
  dropped = 0;
  inSystem = 0;
  /** cores doing work right now */
  busy = 0;
  /** smoothed busy cores, for display */
  busyEma = 0;
  procs: Proc[] = [];
  private done: { t: number; lat: number }[] = [];
  private rr = 0;
  private rand: () => number;
  cfg: SimConfig;

  constructor(cfg: SimConfig) {
    this.cfg = { threads: THREADS, seed: 1, ...cfg };
    this.rand = rngFrom(this.cfg.seed ?? 1);
    for (let i = 0; i < cfg.procs; i++)
      this.procs.push({ ready: [], running: [], io: [], admit: [], active: 0 });
  }

  /** Change the load without resetting the system. */
  setLoad(p: Partial<Pick<SimConfig, "rps" | "cpuMs" | "ioMs">>) {
    this.cfg = { ...this.cfg, ...p };
  }

  advance(ms: number) {
    for (let i = 0; i < ms; i++) this.step();
  }

  private poisson(mean: number): number {
    if (mean <= 0) return 0;
    const L = Math.exp(-mean);
    let k = 0;
    let p = 1;
    do {
      k++;
      p *= this.rand();
    } while (p > L);
    return k - 1;
  }

  private start(p: Proc, r: Req) {
    p.active++;
    r.phase = 0;
    r.rem = r.pre;
    r.held = false;
    p.ready.push(r);
  }

  private finish(p: Proc, r: Req) {
    this.done.push({ t: this.t, lat: this.t - r.t0 });
    this.inSystem--;
    this.completed++;
    p.active--;
    const next = p.admit.shift();
    if (next) this.start(p, next);
  }

  /**
   * A request finished a phase. Returns the request when it keeps its lane or thread (it carries straight on),
   * or null when it moved to the I/O list or left the system.
   */
  private advancePhase(p: Proc, r: Req): Req | null {
    if (r.phase === 0) {
      if (r.io <= 0) {
        r.phase = 2;
        r.rem = r.post;
        return r;
      }
      if (this.cfg.mode === "blockio") {
        r.phase = 1;
        r.held = true;
        r.rem = r.io;
        return r;
      }
      r.phase = 1;
      r.rem = r.io;
      p.io.push(r);
      return null;
    }
    if (r.phase === 1) {
      r.phase = 2;
      r.held = false;
      r.rem = r.post;
      return r;
    }
    this.finish(p, r);
    return null;
  }

  /** One handler per lane (the loop, or one worker per core). Work-conserving: time left in the tick goes to the next handler. */
  private runLanes(p: Proc, share: number) {
    for (let i = 0; i < p.running.length;) {
      let r: Req | null = p.running[i];
      let time = 1;
      while (time > 1e-9) {
        if (!r) {
          r = p.ready.shift() ?? null;
          if (!r) break;
          p.running[i] = r;
        }
        if (r.held) {
          const used = Math.min(r.rem, time);
          r.rem -= used;
          time -= used;
        } else {
          const used = Math.min(r.rem, time * share);
          r.rem -= used;
          time -= used / share;
        }
        if (r.rem > 1e-9) break;
        r = this.advancePhase(p, r);
        if (r) p.running[i] = r;
      }
      if (!r) p.running.splice(i, 1);
      else i++;
    }
  }

  /** Every thread that wants CPU shares the process's single core of capacity equally (the GIL). */
  private runShared(p: Proc, share: number) {
    let time = 1;
    while (time > 1e-9 && p.running.length) {
      const n = p.running.length;
      let least = Infinity;
      for (const r of p.running) if (r.rem < least) least = r.rem;
      const rate = share / n;
      const dt = Math.min(time, least / rate);
      for (const r of p.running) r.rem -= dt * rate;
      time -= dt;
      for (let i = p.running.length - 1; i >= 0; i--) {
        const r = p.running[i];
        if (r.rem > 1e-9) continue;
        const next = this.advancePhase(p, r);
        if (next) p.running[i] = next;
        else p.running.splice(i, 1);
      }
      while (p.ready.length) p.running.push(p.ready.shift() as Req);
    }
  }

  private step() {
    const { mode, cores, procs, rps, cpuMs, ioMs, threads } = this.cfg;
    this.t += 1;

    // arrivals, spread round-robin over the processes
    for (let n = this.poisson(rps / 1000); n > 0; n--) {
      this.arrived++;
      if (this.inSystem >= MAX_IN_SYSTEM) {
        this.dropped++;
        continue;
      }
      const cpu = cpuMs * (0.7 + this.rand() * 0.6);
      const io = ioMs * (0.5 + this.rand());
      const r: Req = {
        t0: this.t,
        pre: cpu * 0.3,
        post: cpu * 0.7,
        io,
        phase: 0,
        rem: 0,
        held: false,
      };
      const p = this.procs[this.rr++ % procs];
      this.inSystem++;
      if (mode === "threads" && p.active >= (threads ?? THREADS)) p.admit.push(r);
      else this.start(p, r);
    }

    // how much CPU work wants a core: one unit per busy loop, per busy GIL, or per running worker
    const lanes = mode === "pool" ? cores : mode === "threads" ? Infinity : 1;
    let demand = 0;
    for (const p of this.procs) {
      while (p.running.length < lanes && p.ready.length) p.running.push(p.ready.shift() as Req);
      if (mode === "pool") demand += p.running.filter((r) => !r.held).length;
      else if (p.running.length && !p.running[0].held) demand += 1;
    }
    const share = demand > 0 ? Math.min(1, cores / demand) : 1;
    this.busy = Math.min(demand, cores);
    this.busyEma += (this.busy - this.busyEma) * 0.02;

    for (const p of this.procs) {
      if (mode === "threads") this.runShared(p, share);
      else this.runLanes(p, share);
      // I/O completes after its wait. Requests already in progress go ahead of new arrivals, so overload
      // shows up as a growing queue of new work rather than as half-finished requests that never complete.
      for (let i = p.io.length - 1; i >= 0; i--) {
        const r = p.io[i];
        r.rem -= 1;
        if (r.rem <= 0) {
          p.io[i] = p.io[p.io.length - 1];
          p.io.pop();
          r.phase = 2;
          r.rem = r.post;
          p.ready.unshift(r);
        }
      }
    }
  }

  /** Throughput and latency percentiles over the last `windowMs`. */
  private statsKey = "";
  private statsVal: Stats | null = null;

  stats(windowMs = 3000): Stats {
    // several callers per paint ask for the same window at the same time
    const key = `${this.t}:${windowMs}`;
    if (this.statsVal && key === this.statsKey) return this.statsVal;
    const cut = this.t - windowMs;
    let i = 0;
    while (i < this.done.length && this.done[i].t < cut) i++;
    if (i > 0) this.done.splice(0, i);
    const lat = Float64Array.from(this.done, (d) => d.lat).sort(); // typed-array sort is numeric and much faster
    const pct = (q: number) =>
      lat.length ? lat[Math.min(lat.length - 1, Math.floor(q * lat.length))] : 0;
    const span = Math.min(windowMs, this.t) / 1000 || 1;
    this.statsKey = key;
    this.statsVal = {
      throughput: lat.length / span,
      p50: pct(0.5),
      p95: pct(0.95),
      p99: pct(0.99),
      samples: lat.length,
    };
    return this.statsVal;
  }

  utilisation(): number {
    return this.busyEma / this.cfg.cores;
  }

  snapshot(): ProcSnapshot[] {
    return this.procs.map((p) => ({
      queue: p.ready.length + p.admit.length,
      running: p.running.length,
      waitingIo: p.io.length,
      blocked: p.running.some((r) => r.held),
      active: p.active,
    }));
  }

  backlog(): number {
    let n = 0;
    for (const p of this.procs) n += p.ready.length + p.admit.length + p.running.length;
    return n;
  }
}
