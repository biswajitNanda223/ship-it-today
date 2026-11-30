"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { endpointKey, endpoints, methodTone, services } from "../catalog";

export function Reference() {
  const [q, setQ] = useState("");
  const [service, setService] = useState("all");
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return endpoints.filter((e) => (service === "all" || e.service === service) && (!t || `${e.method} ${e.path} ${e.summary}`.toLowerCase().includes(t)));
  }, [q, service]);

  return (
    <div className="al-ref shell">
      <div className="al-toolbar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter endpoints… (path, method or words)" aria-label="Filter endpoints" />
        <div role="group" aria-label="Service">
          {[{ id: "all", name: "All" }, ...services].map((s) => (
            <button key={s.id} type="button" aria-pressed={service === s.id} className={service === s.id ? "on" : ""} onClick={() => setService(s.id)}>
              {s.name}
              <small>{s.id === "all" ? endpoints.length : endpoints.filter((e) => e.service === s.id).length}</small>
            </button>
          ))}
        </div>
      </div>

      {services
        .filter((s) => shown.some((e) => e.service === s.id))
        .map((s) => (
          <section key={s.id} id={s.id} className="al-ref-group" aria-label={s.name}>
            <header>
              <h2>{s.name}</h2>
              <span>
                {s.tech} · <code>{s.base || "this site"}</code>
              </span>
            </header>
            {shown
              .filter((e) => e.service === s.id)
              .map((e) => (
                <details key={endpointKey(e)} className="al-ep">
                  <summary>
                    <i className={`al-method ${methodTone[e.method]}`}>{e.method}</i>
                    <code>{e.path}</code>
                    <span>{e.summary}</span>
                  </summary>
                  <div className="al-ep-body">
                    <p className="al-meta">
                      Returns <b>{e.status}</b>
                      {e.kind !== "json" && <i> · {e.kind === "sse" ? "server-sent events" : e.kind === "ws" ? "WebSocket" : "multipart upload"}</i>}
                    </p>
                    {e.request && (
                      <>
                        <h3>Request</h3>
                        <pre className="al-code">{e.request}</pre>
                      </>
                    )}
                    <h3>Response</h3>
                    <pre className="al-code">{e.response}</pre>
                    {e.errors && (
                      <>
                        <h3>Errors</h3>
                        <table className="al-errors">
                          <tbody>
                            {e.errors.map(([code, why]) => (
                              <tr key={code}>
                                <th scope="row">{code}</th>
                                <td>{why}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}
                    {e.notes?.map((n) => (
                      <p key={n} className="al-note">
                        {n}
                      </p>
                    ))}
                    <Link className="al-tryit" href={`/api-lab/try?e=${encodeURIComponent(endpointKey(e))}`}>
                      Try this endpoint →
                    </Link>
                  </div>
                </details>
              ))}
          </section>
        ))}
      {shown.length === 0 && <p className="al-empty">No endpoints match “{q}”.</p>}
    </div>
  );
}
