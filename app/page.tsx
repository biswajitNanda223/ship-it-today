import type { Metadata } from "next";
import Link from "next/link";
import { designLessons, designModules } from "./_lab/data/design";
import { protocolLessons } from "./_lab/data/protocols";
import { questions } from "./_lab/data/practice";
import { networkingDocs } from "./_lab/docs/networkingDocs";
import { systemDesignDocs } from "./_lab/docs/systemDesignDocs";
import "./_home/home.css";

export const metadata: Metadata = {
  title: "Ship It Today — Learn how systems and networks really work",
  description: "Interactive system design, a byte-level protocol explorer, an interview academy and an API lab. Free, in your browser, and it works offline.",
};

// Runs before first paint so a saved dark theme never flashes light.
const themeScript = `try{var p=JSON.parse(localStorage.getItem("ship-it-today:lab:v1")||"{}");var t=p.theme||"system";if(t==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.labTheme=t}catch(e){}`;

const academy: [string, string, string][] = [
  ["High-level design", "/learn/hld", "Architecture case studies, requirements to rollout"],
  ["Low-level design", "/learn/lld", "UML, SOLID and patterns in code"],
  ["OOD interview lab", "/learn/ood", "Eleven object-design cases with Python and FastAPI"],
  ["Diagram studio", "/learn/diagrams", "Class, sequence, DFD, ERD and state diagrams"],
  ["Design patterns", "/learn/patterns", "Twenty-five patterns you can run and inspect"],
  ["Data-intensive systems", "/learn/ddia", "Storage, replication, transactions, streams"],
];

const apiLab: [string, string, string][] = [
  ["REST API engineering", "/api-lab/rest", "Every method, security, performance, webhooks"],
  ["Public API world", "/api-lab/public-apis", "A live API playground across seven categories"],
  ["GenAI backend studio", "/api-lab/genai", "Gateways, RAG, streaming and cost controls"],
  ["RustGIS spatial lab", "/api-lab/rustgis", "A live Rust geospatial service"],
  ["Trading API lab", "/api-lab/trading", "Candles, orders and rate limits"],
  ["Endpoint reference", "/api-lab/reference", "Every endpoint of every service, checked against the code"],
  ["Try a request", "/api-lab/try", "Send real requests, including SSE and WebSocket"],
];

export default function Home() {
  const core = protocolLessons.filter((p) => p.group === "core").length;
  const app = protocolLessons.filter((p) => p.group === "application").length;
  const sec = protocolLessons.filter((p) => p.group === "security").length;

  return (
    <div className="hm" role="presentation">
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <header className="hm-top">
        <Link href="/" className="hm-brand" aria-label="Ship It Today home">
          <span className="hm-mark">S</span>
          <span>
            ship<i>.</i>it<i>.</i>today
          </span>
        </Link>
        <nav aria-label="Main">
          <a href="#system-design">System design</a>
          <a href="#networking">Networking</a>
          <a href="#academy">Academy</a>
          <a href="#api-lab">API Lab</a>
          <a href="#sitemap">Site map</a>
        </nav>
      </header>

      <div role="main" id="top">
        <section className="hm-hero">
          <span className="hm-kicker">Free · interactive · works offline</span>
          <h1>
            See how systems <em>really</em> work.
          </h1>
          <p>
            Step through architectures as animated diagrams. Read every packet byte by byte. Two focused products, one place to start.
          </p>
          <div className="hm-cta">
            <Link className="hm-btn primary" href="/system-design">
              System design →
            </Link>
            <Link className="hm-btn" href="/protocols">
              Networking →
            </Link>
          </div>
        </section>

        {/* ───────── System design ───────── */}
        <section className="hm-block" id="system-design" aria-labelledby="h-sd">
          <div className="hm-block-head">
            <span className="hm-kicker">01 · System design</span>
            <h2 id="h-sd">
              Design it. <em>Scale it.</em>
            </h2>
            <p>
              A step-through course on how real architectures grow and fail, plus tools to practise and written guides to go deeper.
            </p>
          </div>
          <div className="hm-stats" aria-label="System design in numbers">
            <span>
              <b>{designLessons.length}</b> lessons
            </span>
            <span>
              <b>{designModules.length}</b> modules
            </span>
            <span>
              <b>{systemDesignDocs.length}</b> guides
            </span>
            <span>
              <b>{questions.length}</b> practice questions
            </span>
          </div>
          <div className="hm-links">
            <Link href="/system-design" className="hm-link lime">
              <b>The course</b>
              <p>{designLessons.length} interactive lessons from one server to whole systems.</p>
              <span>Start learning →</span>
            </Link>
            <Link href="/system-design/practice" className="hm-link lime">
              <b>Practice</b>
              <p>{questions.length} questions across every module with instant explanations.</p>
              <span>Test yourself →</span>
            </Link>
            <Link href="/system-design/design-lab" className="hm-link lime">
              <b>Design Lab</b>
              <p>Move sliders and toggle components; watch the architecture and numbers respond.</p>
              <span>Size a system →</span>
            </Link>
            <Link href="/system-design/cheatsheets" className="hm-link lime">
              <b>Cheatsheets</b>
              <p>Latency numbers, capacity rules, availability maths and patterns.</p>
              <span>Open reference →</span>
            </Link>
            <Link href="/system-design/docs" className="hm-link lime">
              <b>Written guides</b>
              <p>{systemDesignDocs.length} in-depth articles, including security and defence in depth.</p>
              <span>Read the guides →</span>
            </Link>
          </div>
          <p className="hm-modules">
            <b>Modules:</b> {designModules.join(" · ")}
          </p>
        </section>

        {/* ───────── Networking ───────── */}
        <section className="hm-block net" id="networking" aria-labelledby="h-net">
          <div className="hm-block-head">
            <span className="hm-kicker">02 · Networking</span>
            <h2 id="h-net">
              Watch the internet <em>work.</em>
            </h2>
            <p>An explorer that animates packets across a network and decodes each one, with byte-by-byte guides to the headers that run the internet.</p>
          </div>
          <div className="hm-stats" aria-label="Networking in numbers">
            <span>
              <b>{protocolLessons.length}</b> protocols
            </span>
            <span>
              <b>{core}</b> core
            </span>
            <span>
              <b>{app}</b> application
            </span>
            <span>
              <b>{sec}</b> security
            </span>
            <span>
              <b>{networkingDocs.length}</b> byte-by-byte guides
            </span>
          </div>
          <div className="hm-links">
            <Link href="/protocols" className="hm-link cyan">
              <b>Protocol explorer</b>
              <p>Network and sequence views, a packet table, and a hex decoder. Filter by OSI layer.</p>
              <span>Explore protocols →</span>
            </Link>
            <Link href="/protocols/docs" className="hm-link cyan">
              <b>Byte-by-byte guides</b>
              <p>Ethernet, IPv4, TCP, DNS, HTTP and TLS dissected field by field, with real checksums.</p>
              <span>Read the guides →</span>
            </Link>
            <Link href="/protocols/tcp" className="hm-link cyan">
              <b>Start with TCP</b>
              <p>The three-way handshake, sequence numbers and teardown, decoded.</p>
              <span>Open TCP →</span>
            </Link>
            <Link href="/protocols/tls" className="hm-link cyan">
              <b>Start with TLS</b>
              <p>A ClientHello field by field, then the one-round-trip handshake.</p>
              <span>Open TLS →</span>
            </Link>
          </div>
        </section>

        {/* ───────── Academy ───────── */}
        <section className="hm-block academy" id="academy" aria-labelledby="h-ac">
          <div className="hm-block-head">
            <span className="hm-kicker">03 · Interview academy</span>
            <h2 id="h-ac">
              Go <em>deeper.</em>
            </h2>
            <p>The original design-interview tracks: architecture case studies, object design, diagrams, patterns and data systems.</p>
          </div>
          <div className="hm-grid">
            {academy.map(([title, href, desc]) => (
              <Link key={href} href={href} className="hm-tile">
                <b>{title}</b>
                <p>{desc}</p>
              </Link>
            ))}
          </div>
          <p className="hm-more">
            <Link href="/learn">All academy tracks →</Link>
            <Link href="/world">The original world map →</Link>
          </p>
        </section>

        {/* ───────── API Lab ───────── */}
        <section className="hm-block apilab" id="api-lab" aria-labelledby="h-api">
          <div className="hm-block-head">
            <span className="hm-kicker">04 · API Lab</span>
            <h2 id="h-api">
              Build it. <em>Call it.</em>
            </h2>
            <p>Everything API-related, kept apart from the academy: playgrounds, the four services behind them, a reference and a live request runner.</p>
          </div>
          <div className="hm-grid">
            {apiLab.map(([title, href, desc]) => (
              <Link key={href} href={href} className="hm-tile">
                <b>{title}</b>
                <p>{desc}</p>
              </Link>
            ))}
          </div>
          <p className="hm-more">
            <Link href="/api-lab">Open the API Lab →</Link>
          </p>
        </section>
      </div>

      {/* ───────── Everything, listed ───────── */}
      <footer className="hm-foot" id="sitemap">
        <h2>Site map</h2>
        <div className="hm-map">
          <nav aria-label="System design pages">
            <h3>System design</h3>
            <Link href="/system-design">Course</Link>
            <Link href="/system-design/practice">Practice</Link>
            <Link href="/system-design/design-lab">Design Lab</Link>
            <Link href="/system-design/cheatsheets">Cheatsheets</Link>
            <Link href="/system-design/docs">Guides</Link>
          </nav>
          <nav aria-label="Networking pages">
            <h3>Networking</h3>
            <Link href="/protocols">Protocol explorer</Link>
            <Link href="/protocols/docs">Byte-by-byte guides</Link>
          </nav>
          <nav aria-label="Academy pages">
            <h3>Academy</h3>
            <Link href="/learn">All tracks</Link>
            {academy.map(([t, h]) => (
              <Link key={h} href={h}>
                {t}
              </Link>
            ))}
          </nav>
          <nav aria-label="API Lab pages">
            <h3>API Lab</h3>
            <Link href="/api-lab">Overview</Link>
            {apiLab.map(([t, h]) => (
              <Link key={h} href={h}>
                {t}
              </Link>
            ))}
            <Link href="/api-lab/rest/notifications">Alert notifications</Link>
          </nav>
          <nav aria-label="More pages">
            <h3>More</h3>
            <Link href="/world">World map</Link>
          </nav>
        </div>
        <p className="hm-fine">Built to be read, stepped through and kept offline. Progress is saved in your browser only.</p>
      </footer>
    </div>
  );
}
