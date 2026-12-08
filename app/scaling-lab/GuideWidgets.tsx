"use client";

import { useEffect, useState } from "react";

/* ---------- 1. the machine ---------- */
export function Machine() {
  const [n, setN] = useState(4);
  const [smt, setSmt] = useState(true);
  const t = smt ? 2 : 1;
  const logical = n * t;
  return (
    <div className="sl-card">
      <div className="sl-row" style={{ marginBottom: 12 }}>
        <div style={{ flex: 1, minWidth: 140 }}>
          <label htmlFor="m-cores">
            Physical cores<span className="v">{n}</span>
          </label>
          <input
            id="m-cores"
            type="range"
            min={1}
            max={16}
            value={n}
            onChange={(e) => setN(+e.target.value)}
          />
        </div>
        <button
          type="button"
          className="sl-btn"
          aria-pressed={smt}
          onClick={() => setSmt((v) => !v)}
        >
          Hyper-threading: {smt ? "on" : "off"}
        </button>
      </div>
      <div className="sl-pkg">
        <div className="sl-corebox">
          {Array.from({ length: n }, (_, i) => (
            <div className="sl-coreu" key={i}>
              <b>Core {i}</b>
              {Array.from({ length: t }, (_, k) => (
                <div className="sl-hwt" key={k}>
                  logical CPU {i * t + k}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="sl-l3">Shared L3 cache</div>
      </div>
      <p className="num" style={{ marginBottom: 0 }}>
        {n} core{n > 1 ? "s" : ""} → {logical} logical CPUs. Roughly {n} cores of real compute
        {smt ? " (+20–30% from SMT)" : ""}. The OS shows {logical}.
      </p>
    </div>
  );
}

/* ---------- 3. one request, end to end ---------- */
const STEPS = [
  {
    t: "Connect: DNS, TCP handshake",
    n: ["client", "lb"],
    time: "≈ 1 round trip (10–100 ms)",
    cpu: "Almost none in your app",
    d: "The client resolves the hostname, then opens a TCP connection (SYN, SYN-ACK, ACK). The OS kernel on the server answers the handshake itself and parks the finished connection in the listen queue. Your code has not run yet. Keep-alive and HTTP/2 reuse this connection so later requests skip these steps.",
  },
  {
    t: "TLS handshake",
    n: ["client", "lb"],
    time: "≈ 1 round trip with TLS 1.3",
    cpu: "Real CPU: public-key crypto",
    d: "Key exchange and certificate signing cost a fraction of a millisecond of CPU per new connection, which matters at thousands of new connections per second. Most teams terminate TLS at a load balancer or proxy so app cores spend time on business logic. Bulk encryption afterwards is cheap thanks to AES hardware instructions.",
  },
  {
    t: "Packet reaches the NIC and a core",
    n: ["kernel"],
    time: "≈ 1–20 µs of CPU per packet",
    cpu: "Kernel CPU (not your code)",
    d: "The network card copies the packet into RAM by DMA, then signals a core with an interrupt, or the kernel polls (NAPI). A core runs the network softirq: IP, then TCP processing, checksums and ACKs. Multi-queue NICs spread connections across cores. At high packet rates this kernel work alone can consume whole cores, and it shows up as system or softirq time, not as your app.",
  },
  {
    t: "Bytes wait in the socket buffer, epoll wakes you",
    n: ["kernel", "app"],
    time: "≈ 2–5 µs wake-up",
    cpu: "Scheduler picks your thread",
    d: "The kernel appends the bytes to the connection's receive buffer and marks the socket ready. Your event loop thread has been sleeping inside epoll_wait, which uses no CPU. The kernel makes it runnable and the scheduler puts it on a free core. If every core is busy, it waits in the run queue. That wait is the first place queueing delay appears.",
  },
  {
    t: "Parse HTTP, route, validate",
    n: ["app"],
    time: "≈ 20–200 µs of CPU",
    cpu: "Your process: runs on the loop thread",
    d: "The loop calls read(), the HTTP parser extracts headers and body, the router picks a handler, and the schema validator (Ajv or Pydantic) checks the input. Everything on this single thread is serial: while it works, no other request on this process makes progress.",
  },
  {
    t: "Handler awaits the database",
    n: ["app", "db"],
    time: "≈ 10 µs CPU, then 1–10 ms waiting",
    cpu: "Your core is free during the wait",
    d: "await db.query() writes the query to the DB socket, registers it with epoll and returns control to the loop. The loop goes straight to the next ready request. This is the whole point of async: waiting costs memory for a paused coroutine and nearly zero CPU. In a blocking handler the core would sit idle behind this single request instead.",
  },
  {
    t: "DB reply arrives, handler resumes",
    n: ["db", "kernel", "app"],
    time: "≈ 100 µs–2 ms of CPU for decode",
    cpu: "Your process again",
    d: "The reply travels the same path as steps 3 and 4, in reverse, from the DB. The loop resumes your function after the await. Decoding rows, ORM object creation and business logic run here, and this is usually the largest slice of your CPU time per request.",
  },
  {
    t: "Serialize and compress",
    n: ["app"],
    time: "≈ 50 µs–several ms of CPU",
    cpu: "Your process, scales with response size",
    d: "The response object becomes JSON (fast-json-stringify in Fastify, Pydantic in FastAPI). Large payloads also cost compression time: gzip, and especially brotli at high levels, can dominate CPU for big responses. Consider compressing at the proxy or caching the compressed bytes.",
  },
  {
    t: "Write, kernel sends, client receives",
    n: ["app", "kernel", "lb", "client"],
    time: "≈ 10 µs CPU, then half a round trip",
    cpu: "Kernel again, TCP segmentation",
    d: "write() copies the bytes into the kernel send buffer and returns. The kernel segments the data and the NIC transmits it by DMA. Your loop has already moved on. The client sees the first byte about half a round trip later.",
  },
] as const;
const NODES: [string, string, string][] = [
  ["client", "Client", "browser / mobile"],
  ["lb", "Load balancer", "TLS proxy"],
  ["kernel", "NIC + kernel", "interrupts, TCP"],
  ["app", "Your process", "event loop"],
  ["db", "Database", "separate machine"],
];
const BUDGET: [string, number, string][] = [
  ["Network, client ↔ LB", 30, "var(--muted)"],
  ["Load balancer", 0.3, "var(--purple)"],
  ["Kernel rx/tx", 0.05, "var(--purple)"],
  ["Your CPU: parse, validate", 0.15, "var(--sl-bad)"],
  ["Your CPU: handler + decode", 0.9, "var(--sl-bad)"],
  ["Your CPU: serialize", 0.45, "var(--sl-bad)"],
  ["DB round trip (network + DB work)", 5.5, "var(--sl-warn)"],
];

export function RequestPath() {
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(false);
  useEffect(() => {
    if (!play) return;
    const id = setInterval(() => setI((v) => (v + 1) % STEPS.length), 4500);
    return () => clearInterval(id);
  }, [play]);
  const s = STEPS[i];
  const total = BUDGET.reduce((a, p) => a + p[1], 0);
  const mine = BUDGET.filter((p) => p[2] === "var(--sl-bad)").reduce((a, p) => a + p[1], 0);
  return (
    <>
      <div className="sl-card">
        <div className="sl-nodes">
          {NODES.map(([k, t, sub]) => (
            <div
              key={k}
              className={`sl-nd${s.n.some((x) => x === k) ? " on" : ""}${k === "app" ? " app" : ""}`}
            >
              {t}
              <small>{sub}</small>
            </div>
          ))}
        </div>
        <div className="sl-mt" style={{ minHeight: 200 }} aria-live="polite">
          <div className="sl-kicker">
            Step {i + 1} of {STEPS.length}
          </div>
          <h3 style={{ margin: "8px 0 10px", fontSize: 22, letterSpacing: "-0.04em" }}>{s.t}</h3>
          <p style={{ margin: 0, fontSize: 15, color: "var(--ink)", maxWidth: 760 }}>{s.d}</p>
          <div className="sl-chips">
            <span className="sl-tag">{s.time}</span>
            <span className="sl-tag hot">{s.cpu}</span>
          </div>
        </div>
        <div className="sl-row" style={{ justifyContent: "space-between", marginTop: 10 }}>
          <div className="sl-row">
            <button
              type="button"
              className="sl-btn"
              onClick={() => {
                setPlay(false);
                setI((v) => (v - 1 + STEPS.length) % STEPS.length);
              }}
            >
              Back
            </button>
            <button
              type="button"
              className="sl-btn primary"
              onClick={() => {
                setPlay(false);
                setI((v) => (v + 1) % STEPS.length);
              }}
            >
              Next step
            </button>
            <button
              type="button"
              className="sl-btn"
              aria-pressed={play}
              onClick={() => setPlay((p) => !p)}
            >
              {play ? "Stop" : "Auto-play"}
            </button>
          </div>
          <div className="sl-dots">
            {STEPS.map((x, k) => (
              <button
                key={x.t}
                type="button"
                className="sl-btn"
                aria-pressed={k === i}
                aria-label={`Step ${k + 1}: ${x.t}`}
                onClick={() => {
                  setPlay(false);
                  setI(k);
                }}
              >
                {k + 1}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="sl-card sl-mt">
        <h3>Where the milliseconds go (warm connection, example)</h3>
        <div className="sl-stack">
          {BUDGET.map((p) => (
            <div
              key={p[0]}
              title={`${p[0]}: ${p[1]} ms`}
              style={{ flex: `${p[1]} 1 0`, background: p[2] }}
            />
          ))}
        </div>
        <div className="sl-keys">
          {[
            ["Network", "var(--muted)"],
            ["Proxy and kernel", "var(--purple)"],
            ["Your process CPU", "var(--sl-bad)"],
            ["Database", "var(--sl-warn)"],
          ].map(([l, c]) => (
            <span key={l}>
              <i style={{ background: c }} />
              {l}
            </span>
          ))}
        </div>
        <p>
          Total ≈ <b className="num">{total.toFixed(1)} ms</b>, of which your process burns{" "}
          <b className="num">{mine.toFixed(1)} ms of CPU</b> ({((mine / total) * 100).toFixed(0)}%).
          One core spends that on this request, so it can serve at most about{" "}
          <b className="num">{Math.floor(1000 / mine)}</b> such requests per second, however long
          the user waits. Illustrative numbers.
        </p>
      </div>
    </>
  );
}

/* ---------- 6. scaling calculator ---------- */
export function ScaleCalc() {
  const [R, setR] = useState(800);
  const [U, setU] = useState(4);
  const [I, setI] = useState(40);
  const [T, setT] = useState(65);
  const busy = (R * U) / 1000;
  const cores = busy / (T / 100);
  const wc = Math.max(1, Math.ceil(cores));
  const inflight = (R * (U + I)) / 1000;
  const dbWait = (R * I) / 1000;
  const perCore = Math.floor((1000 / U) * (T / 100));
  const items: [string, string, number, number, number, number, (n: number) => void, string][] = [
    ["c-r", "Target requests / s", R, 10, 20000, 10, setR, R.toLocaleString()],
    ["c-u", "CPU ms per request", U, 0.2, 50, 0.1, setU, String(U)],
    ["c-i", "I/O wait ms per request", I, 0, 500, 5, setI, String(I)],
    ["c-t", "Target CPU utilisation", T, 30, 90, 5, setT, `${T}%`],
  ];
  return (
    <div className="sl-grid sl-g2 sl-mt">
      <div className="sl-card sl-ctl">
        {items.map(([id, label, v, min, max, step, on, show]) => (
          <div key={id}>
            <label htmlFor={id}>
              {label}
              <span className="v">{show}</span>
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
        ))}
      </div>
      <div className="sl-card">
        <div className="sl-stats" style={{ gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
          <div className="sl-stat">
            <b>{busy.toFixed(2)}</b>
            <span>cores of pure CPU work</span>
          </div>
          <div className="sl-stat">
            <b>{wc}</b>
            <span>cores to provision at {T}% target</span>
          </div>
          <div className="sl-stat">
            <b>{Math.ceil(inflight).toLocaleString()}</b>
            <span>requests in flight (Little&apos;s law)</span>
          </div>
          <div className="sl-stat">
            <b>{Math.ceil(dbWait).toLocaleString()}</b>
            <span>average DB calls waiting at once</span>
          </div>
        </div>
        <p>
          One worker per core means{" "}
          <b>
            {wc} worker{wc > 1 ? "s" : ""}
          </b>
          , each sustaining about <b className="num">{perCore}</b> requests/s at this CPU cost. If
          the average DB call holds a connection for the whole wait, plan for at least{" "}
          <b className="num">{Math.ceil(dbWait)}</b> connections in total, so about{" "}
          <b className="num">{Math.ceil(dbWait / wc)}</b> per worker, and check that the sum fits
          your database limit.
        </p>
      </div>
    </div>
  );
}
