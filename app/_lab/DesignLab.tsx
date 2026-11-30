"use client";

import { useMemo, useState } from "react";
import { useT } from "./i18n";
import { Stage } from "./Stage";
import { usePrefs } from "./store";
import type { Flow, SceneEdge, SceneNode } from "./types";

const fmt = (n: number) => (n >= 1e9 ? `${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e4 ? `${Math.round(n / 1e3)}k` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(Math.round(n)));

function Slider({ label, value, min, max, step = 1, unit = "", onChange, show }: { label: string; value: number; min: number; max: number; step?: number; unit?: string; onChange: (v: number) => void; show?: (v: number) => string }) {
  return (
    <label className="lab-slider">
      <span>
        {label}
        <b>
          {show ? show(value) : value}
          {unit}
        </b>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

function Toggle({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) {
  return (
    <button type="button" className={`lab-toggle${on ? " on" : ""}`} role="switch" aria-checked={on} onClick={() => onChange(!on)}>
      <i />
      {label}
    </button>
  );
}

export function DesignLab() {
  const t = useT();
  const { speed } = usePrefs();
  const [dauLog, setDauLog] = useState(7); // 10^7
  const [reqs, setReqs] = useState(20);
  const [readPct, setReadPct] = useState(90);
  const [kb, setKb] = useState(20);
  const [perServer, setPerServer] = useState(1000);
  const [lb, setLb] = useState(true);
  const [cache, setCache] = useState(true);
  const [hit, setHit] = useState(90);
  const [replicas, setReplicas] = useState(2);
  const [cdn, setCdn] = useState(false);

  const dau = Math.round(Math.pow(10, dauLog));
  const r = useMemo(() => {
    const avg = (dau * reqs) / 86400;
    const peak = avg * 3;
    const reads = peak * (readPct / 100);
    const writes = peak - reads;
    const dbReads = cache ? reads * (1 - hit / 100) : reads;
    const servers = Math.max(1, Math.ceil((peak / perServer) * 1.3));
    const dbReadNodes = Math.max(1, Math.ceil(dbReads / 5000));
    const readCapacity = (1 + replicas) * 5000;
    const shards = Math.max(1, Math.ceil(writes / 2000));
    const egressKB = cdn ? kb * 0.2 : kb;
    const mbps = (peak * egressKB * 8) / 1000;
    const storageGB = (dau * reqs * ((100 - readPct) / 100) * kb) / 1e6;
    const dbOverloaded = dbReads > readCapacity;
    const appOverloaded = false;
    const p95 = 30 + (cache ? 6 : 45) + (cdn ? -10 : 0) + (dbOverloaded ? 600 : 0) + (lb ? 0 : peak > perServer ? 800 : 0);
    const bottleneck = !lb && peak > perServer ? "A single server can't take this peak: add a load balancer and more servers." : dbOverloaded ? `Reads on the database (${fmt(dbReads)}/s) exceed what ${1 + replicas} node(s) can serve: add replicas or raise the cache hit rate.` : writes > 2000 ? `Writes (${fmt(writes)}/s) exceed one primary: you'll need ${shards} shards.` : "No obvious bottleneck at this scale.";
    return { avg, peak, reads, writes, dbReads, servers, dbReadNodes, readCapacity, shards, mbps, storageGB, p95, dbOverloaded, appOverloaded, bottleneck };
  }, [dau, reqs, readPct, kb, perServer, lb, cache, hit, replicas, cdn]);

  // build the diagram from the choices
  const scene = useMemo(() => {
    const nodes: SceneNode[] = [{ id: "u", kind: "user", label: "Users", sub: `${fmt(dau)}/day`, x: 90, y: 280 }];
    const edges: SceneEdge[] = [];
    const flows: Flow[] = [];
    let prev = "u";
    if (cdn) {
      nodes.push({ id: "cdn", kind: "cdn", label: "CDN", x: 250, y: 130 });
      edges.push({ from: "u", to: "cdn" });
    }
    if (lb) {
      nodes.push({ id: "lb", kind: "lb", label: "Balancer", x: 280, y: 280 });
      edges.push({ from: "u", to: "lb" });
      flows.push({ from: "u", to: "lb", tone: "req", label: `${fmt(r.peak)}/s` });
      prev = "lb";
    }
    nodes.push({ id: "app", kind: "server", label: `App ×${r.servers}`, sub: r.servers > 1 ? "stateless" : undefined, x: 520, y: 280 });
    edges.push({ from: prev, to: "app" });
    flows.push({ from: prev, to: "app", tone: !lb && r.peak > perServer ? "err" : "req" });
    if (cache) {
      nodes.push({ id: "cache", kind: "cache", label: "Cache", sub: `${hit}% hits`, x: 760, y: 130 });
      edges.push({ from: "app", to: "cache" });
      flows.push({ from: "app", to: "cache", tone: "hit" });
    }
    nodes.push({ id: "db", kind: "db", label: r.shards > 1 ? `Primary ×${r.shards}` : "Primary", sub: `${fmt(r.writes)} w/s`, x: 780, y: 330 });
    edges.push({ from: "app", to: "db" });
    flows.push({ from: "app", to: "db", tone: r.dbOverloaded ? "err" : "data", label: `${fmt(r.dbReads)} r/s` });
    for (let i = 0; i < Math.min(replicas, 3); i++) {
      const id = `rep${i}`;
      nodes.push({ id, kind: "db", label: `Replica ${i + 1}`, x: 940, y: 220 + i * 120 });
      edges.push({ from: "db", to: id, dashed: true });
    }
    return { nodes, edges, flows };
  }, [dau, lb, cache, hit, cdn, replicas, r, perServer]);

  return (
    <div className="lab-lesson">
      <header className="lab-lesson-head">
        <div className="lab-crumbs">
          <span>{t("designLab")}</span>
        </div>
        <div className="lab-title-row">
          <h1>
            Size a system, <em>live.</em>
          </h1>
        </div>
        <p className="lab-lede">Move the sliders, flip the building blocks, and watch the architecture and the numbers respond. All estimates are back-of-envelope.</p>
      </header>

      <div className="lab-workbench">
        <section className="lab-stage-card">
          <div className="lab-stage-top">
            <div className="lab-metrics">
              {[
                ["Peak", `${fmt(r.peak)}/s`],
                ["App servers", String(r.servers)],
                ["DB reads", `${fmt(r.dbReads)}/s`],
                ["p95", `${Math.round(r.p95)} ms`],
              ].map(([k, v]) => (
                <div key={k} className={`lab-metric${k === "p95" && r.p95 > 300 ? " bad" : ""}`}>
                  <span className="lab-metric-label">{k}</span>
                  <span className="lab-metric-value">{v}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="lab-stage-body">
            <Stage nodes={scene.nodes} edges={scene.edges} active={scene.nodes.map((n) => n.id)} flows={scene.flows} runKey={`${lb}-${cache}-${cdn}-${replicas}-${r.servers}`} speed={speed} />
          </div>
          <div className={`lab-callout ${r.bottleneck.startsWith("No") ? "tip" : "warn"} lab-verdict`}>
            <b>{r.bottleneck.startsWith("No") ? t("correct") : t("watchOut")}</b>
            <span>{r.bottleneck}</span>
          </div>
          <table className="lab-table lab-results">
            <tbody>
              {[
                ["Average requests", `${fmt(r.avg)}/s`],
                ["Reads / writes at peak", `${fmt(r.reads)} / ${fmt(r.writes)} per s`],
                ["Egress at peak", `${r.mbps >= 1000 ? (r.mbps / 1000).toFixed(1) + " Gbps" : Math.round(r.mbps) + " Mbps"}`],
                ["New data per day", `${r.storageGB >= 1000 ? (r.storageGB / 1000).toFixed(1) + " TB" : Math.round(r.storageGB) + " GB"}`],
                ["Read capacity (primary + replicas)", `${fmt(r.readCapacity)}/s`],
                ["Write shards needed", String(r.shards)],
              ].map(([a, b]) => (
                <tr key={a}>
                  <th scope="row">{a}</th>
                  <td>{b}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <aside className="lab-side">
          <div className="lab-card">
            <span className="lab-kicker">Workload</span>
            <Slider label="Daily users" value={dauLog} min={4} max={8.5} step={0.1} onChange={setDauLog} show={() => fmt(dau)} />
            <Slider label="Requests per user per day" value={reqs} min={1} max={200} onChange={setReqs} />
            <Slider label="Reads" value={readPct} min={50} max={99} unit="%" onChange={setReadPct} />
            <Slider label="Payload" value={kb} min={1} max={500} unit=" KB" onChange={setKb} />
          </div>
          <div className="lab-card">
            <span className="lab-kicker">Building blocks</span>
            <div className="lab-toggles">
              <Toggle label="Load balancer" on={lb} onChange={setLb} />
              <Toggle label="Cache" on={cache} onChange={setCache} />
              <Toggle label="CDN" on={cdn} onChange={setCdn} />
            </div>
            {cache && <Slider label="Cache hit rate" value={hit} min={0} max={99} unit="%" onChange={setHit} />}
            <Slider label="Read replicas" value={replicas} min={0} max={6} onChange={setReplicas} />
            <Slider label="Requests per server" value={perServer} min={200} max={5000} step={100} unit="/s" onChange={setPerServer} />
          </div>
        </aside>
      </div>
    </div>
  );
}
