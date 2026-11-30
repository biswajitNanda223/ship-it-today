"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { endpointKey, endpoints, methodTone, services, type Endpoint, type ServiceId } from "../catalog";

interface Result {
  status?: string;
  ms?: number;
  body: string;
  error?: string;
  live?: boolean;
}

const paramNames = (path: string) => [...path.matchAll(/[:{]([A-Za-z_]+)\}?/g)].map((m) => m[1]);
const fill = (path: string, values: Record<string, string>) => path.replace(/:([A-Za-z_]+)|\{([A-Za-z_]+)\}/g, (_, a, b) => encodeURIComponent(values[a ?? b] || `<${a ?? b}>`));
const pretty = (text: string) => {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
};

export function TryIt() {
  const [service, setService] = useState<ServiceId>("site");
  const [key, setKey] = useState(endpointKey(endpoints[0]));
  const [bases, setBases] = useState<Record<string, string>>(() => Object.fromEntries(services.map((s) => [s.id, s.base])));
  const [params, setParams] = useState<Record<string, string>>({});
  const [body, setBody] = useState(endpoints[0].request ?? "");
  const [wsMessage, setWsMessage] = useState("hello");
  const [file, setFile] = useState<File | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  // the page's own origin: empty on the server, the real one in the browser, with no hydration mismatch
  const origin = useSyncExternalStore(
    () => () => undefined,
    () => window.location.origin,
    () => "",
  );
  const abort = useRef<AbortController | null>(null);
  const socket = useRef<WebSocket | null>(null);

  const list = useMemo(() => endpoints.filter((e) => e.service === service), [service]);
  const ep: Endpoint = endpoints.find((e) => endpointKey(e) === key) ?? list[0];

  const choose = (e: Endpoint) => {
    abort.current?.abort();
    socket.current?.close();
    setKey(endpointKey(e));
    setService(e.service);
    setBody(e.request && e.kind !== "multipart" ? e.request : "");
    setParams({});
    setResult(null);
    setBusy(false);
  };

  // deep links from the reference: ?e=<key> or ?service=<id>
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const wanted = q.get("e");
    const hit = wanted ? endpoints.find((e) => endpointKey(e) === wanted) : undefined;
    const svc = q.get("service") as ServiceId | null;
    const t = window.setTimeout(() => {
      if (hit) choose(hit);
      else if (svc && services.some((s) => s.id === svc)) choose(endpoints.find((e) => e.service === svc) ?? endpoints[0]);
    }, 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(
    () => () => {
      abort.current?.abort();
      socket.current?.close();
    },
    [],
  );

  const base = (bases[ep.service] || origin).replace(/\/$/, "");
  const path = fill(ep.path, params);
  const url = `${base}${path}`;
  const curl =
    ep.kind === "ws"
      ? `npx wscat -c ${url.replace(/^http/, "ws")}`
      : ep.kind === "multipart"
        ? `curl -X ${ep.method} -F image=@photo.png ${url}`
        : `curl -N -X ${ep.method} ${url}${body.trim() && ep.method !== "GET" ? ` \\\n  -H 'Content-Type: application/json' \\\n  -d '${body.replace(/\s+/g, " ")}'` : ""}`;

  async function send() {
    abort.current?.abort();
    socket.current?.close();
    setBusy(true);
    setResult({ body: "" });
    const started = performance.now();
    try {
      if (ep.kind === "ws") {
        const ws = new WebSocket(url.replace(/^http/, "ws"));
        socket.current = ws;
        let log = "";
        ws.onopen = () => {
          log += "● connected\n";
          setResult({ status: "101 open", body: log, live: true });
          ws.send(wsMessage);
          log += `→ ${wsMessage}\n`;
        };
        ws.onmessage = (m) => {
          log += `← ${m.data}\n`;
          setResult({ status: "101 open", body: log, live: true });
        };
        ws.onerror = () => setResult({ body: log, error: `Could not open ${url.replace(/^http/, "ws")}. Is the service running, and does it allow this origin?` });
        ws.onclose = () => {
          setBusy(false);
          setResult((r) => (r ? { ...r, live: false, body: r.body + "● closed\n" } : r));
        };
        return;
      }
      const controller = new AbortController();
      abort.current = controller;
      const init: RequestInit = { method: ep.method, signal: controller.signal, headers: {} };
      if (ep.kind === "multipart") {
        if (!file) {
          setResult({ body: "", error: "Choose an image file first." });
          setBusy(false);
          return;
        }
        const form = new FormData();
        form.append("image", file);
        init.body = form;
      } else if (ep.method !== "GET" && body.trim()) {
        init.headers = { "Content-Type": "application/json" };
        init.body = body;
      }
      const res = await fetch(url, init);
      const status = `${res.status} ${res.statusText}`.trim();
      if (ep.kind === "sse" && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let text = "";
        setResult({ status, body: "", live: true });
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          text += decoder.decode(value, { stream: true });
          setResult({ status, ms: performance.now() - started, body: text, live: true });
        }
        setResult({ status, ms: performance.now() - started, body: text });
      } else {
        const text = await res.text();
        setResult({ status, ms: performance.now() - started, body: pretty(text) });
      }
    } catch (err) {
      if ((err as Error).name === "AbortError") setResult((r) => (r ? { ...r, live: false } : r));
      else setResult({ body: "", error: `Could not reach ${base || "this site"}. Is the service running (see the run commands), and does it allow this origin via CORS? ${(err as Error).message}` });
    } finally {
      if (ep.kind !== "ws") setBusy(false);
    }
  }

  const stop = () => {
    abort.current?.abort();
    socket.current?.close();
    setBusy(false);
  };

  const svc = services.find((s) => s.id === ep.service)!;
  const names = paramNames(ep.path);

  return (
    <div className="al-try shell">
      <aside className="al-try-list" aria-label="Endpoints">
        <div className="al-tabs" role="tablist">
          {services.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={service === s.id} className={service === s.id ? "on" : ""} onClick={() => choose(endpoints.find((e) => e.service === s.id) ?? endpoints[0])}>
              {s.name}
            </button>
          ))}
        </div>
        <ul>
          {list.map((e) => (
            <li key={endpointKey(e)}>
              <button type="button" className={endpointKey(e) === key ? "on" : ""} onClick={() => choose(e)}>
                <i className={`al-method ${methodTone[e.method]}`}>{e.method}</i>
                <code>{e.path}</code>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="al-try-main" aria-label="Request">
        <p className="al-summary">{ep.summary}</p>
        <label className="al-field">
          <span>Base URL</span>
          <input value={bases[ep.service] ?? ""} placeholder={ep.service === "site" ? "this site" : svc.base} onChange={(e) => setBases({ ...bases, [ep.service]: e.target.value })} />
        </label>
        {names.map((n) => (
          <label className="al-field" key={n}>
            <span>
              Path parameter <code>{n}</code>
            </span>
            <input value={params[n] ?? ""} placeholder={n} onChange={(e) => setParams({ ...params, [n]: e.target.value })} />
          </label>
        ))}
        <div className="al-url">
          <i className={`al-method ${methodTone[ep.method]}`}>{ep.method}</i>
          <code>{url}</code>
        </div>

        {ep.kind === "ws" && (
          <label className="al-field">
            <span>Message to send</span>
            <input value={wsMessage} onChange={(e) => setWsMessage(e.target.value)} />
          </label>
        )}
        {ep.kind === "multipart" && (
          <label className="al-field">
            <span>Image file (max 5 MB)</span>
            <input type="file" accept="image/*" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
          </label>
        )}
        {ep.kind !== "ws" && ep.kind !== "multipart" && ep.method !== "GET" && ep.method !== "DELETE" && (
          <label className="al-field">
            <span>JSON body</span>
            <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={8} spellCheck={false} />
          </label>
        )}

        <div className="al-send">
          <button type="button" className="button primary" onClick={send} disabled={busy && ep.kind !== "sse" && ep.kind !== "ws"}>
            {busy ? "Running…" : "Send"} <span>→</span>
          </button>
          {busy && (
            <button type="button" className="button ghost" onClick={stop}>
              Stop
            </button>
          )}
          <button type="button" className="button ghost" onClick={() => void navigator.clipboard?.writeText(curl)}>
            Copy as curl
          </button>
        </div>
        {svc.id !== "site" && (
          <details className="al-run">
            <summary>Start the {svc.name} locally</summary>
            <pre>{svc.run.join("\n")}</pre>
          </details>
        )}
      </section>

      <section className="al-try-result" aria-live="polite" aria-label="Response">
        <header>
          <b>Response</b>
          {result?.status && <span className={`al-status ${result.status.startsWith("2") || result.status.startsWith("1") ? "ok" : "bad"}`}>{result.status}</span>}
          {result?.ms !== undefined && <span className="al-ms">{result.ms.toFixed(0)} ms</span>}
          {result?.live && <span className="al-live">● live</span>}
        </header>
        {result?.error ? <p className="al-error">{result.error}</p> : <pre className="al-code">{result ? result.body || "…" : "Send a request to see the response."}</pre>}
        <details className="al-expected">
          <summary>Expected response</summary>
          <pre className="al-code">{ep.response}</pre>
        </details>
      </section>
    </div>
  );
}
