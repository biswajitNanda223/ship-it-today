import type { Metadata } from "next";
import Link from "next/link";
import { ApiNav } from "./ApiNav";
import { endpoints, errorContract, services } from "./catalog";
import "./api-lab.css";

export const metadata: Metadata = {
  title: "API Lab — Ship It Today",
  description: "Playgrounds, the services behind them, a complete endpoint reference and a live request runner.",
};

const playgrounds: [string, string, string, string][] = [
  ["REST API engineering", "/api-lab/rest", "Every method, security, performance, webhooks and testing", "Lessons + 7 method playgrounds"],
  ["Public API world", "/api-lab/public-apis", "Practise real API shapes across seven categories", "69 endpoints"],
  ["Alert notifications", "/api-lab/rest/notifications", "An alert as a state machine: accept, route, deliver, acknowledge", "Live lifecycle"],
  ["GenAI backend studio", "/api-lab/genai", "Gateways, RAG, streaming, tools, jobs and cost controls", "SSE · WebSocket · jobs"],
  ["RustGIS spatial lab", "/api-lab/rustgis", "Query space with an R-tree and see every result on a map", "Live route handler"],
  ["Trading API lab", "/api-lab/trading", "Candles, orders and rate limits against a simulated market", "Streaming chart"],
];

export default function ApiLabHome() {
  const count = (id: string) => endpoints.filter((e) => e.service === id).length;
  return (
    <main className="course-page al-page">
      <ApiNav />
      <header className="al-hero shell">
        <span className="course-index">SHIP IT TODAY · API LAB</span>
        <h1>
          Build it. Call it.
          <br />
          <em>Inspect every byte.</em>
        </h1>
        <p>
          Everything API-related in one place, kept apart from the interview academy: interactive playgrounds, the four services behind them, a reference that is
          checked against the code, and a runner that sends real requests.
        </p>
        <div className="al-stats">
          <b>
            {endpoints.length}
            <span>ENDPOINTS</span>
          </b>
          <b>
            {services.length}
            <span>SERVICES</span>
          </b>
          <b>
            {playgrounds.length}
            <span>PLAYGROUNDS</span>
          </b>
          <b>
            1<span>ERROR CONTRACT</span>
          </b>
        </div>
        <div className="al-actions">
          <Link className="button primary" href="/api-lab/try">
            Try a request <span>→</span>
          </Link>
          <Link className="button ghost" href="/api-lab/reference">
            Read the reference
          </Link>
        </div>
      </header>

      <section className="al-section shell" aria-labelledby="al-play">
        <span className="al-kicker">01 · PLAYGROUNDS</span>
        <h2 id="al-play">Learn by calling things.</h2>
        <div className="al-grid">
          {playgrounds.map(([title, href, copy, tag]) => (
            <Link key={href} href={href} className="al-card">
              <b>{title}</b>
              <p>{copy}</p>
              <span>{tag}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="al-section shell" aria-labelledby="al-svc">
        <span className="al-kicker">02 · SERVICES</span>
        <h2 id="al-svc">The four services behind them.</h2>
        <div className="al-grid two">
          {services.map((s) => (
            <article key={s.id} className="al-card static">
              <header>
                <b>{s.name}</b>
                <i>{s.tech}</i>
              </header>
              <p>{s.blurb}</p>
              <pre aria-label={`Run ${s.name}`}>{s.run.join("\n")}</pre>
              <footer>
                <span>{count(s.id)} endpoints</span>
                <Link href={`/api-lab/reference#${s.id}`}>Reference →</Link>
                <Link href={`/api-lab/try?service=${s.id}`}>Try →</Link>
              </footer>
            </article>
          ))}
        </div>
        <table className="al-ports">
          <caption>Default ports: run all of them together</caption>
          <thead>
            <tr>
              <th>Port</th>
              <th>Service</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>3000</td>
              <td>This website (and its route handlers)</td>
            </tr>
            <tr>
              <td>4000</td>
              <td>Fastify learning API</td>
            </tr>
            <tr>
              <td>4100</td>
              <td>RustGIS</td>
            </tr>
            <tr>
              <td>4200</td>
              <td>FastAPI lab service</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="al-section shell" aria-labelledby="al-err">
        <span className="al-kicker">03 · ONE CONTRACT</span>
        <h2 id="al-err">Every service fails the same way.</h2>
        <p className="al-lede">
          Whichever service answers, a failure has one shape. Clients write one error handler, and the code is stable enough to branch on.
        </p>
        <pre className="al-code">{errorContract}</pre>
      </section>
    </main>
  );
}
