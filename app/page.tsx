import type { Metadata } from "next";
import Link from "next/link";
import {
  designCatalog,
  designDocsCatalog,
  protocolCatalog,
  protocolDocsCatalog,
} from "./_lab/catalog";
import { designLessons, designModules } from "./_lab/data/design";
import { questions } from "./_lab/data/practice";
import { protocolLessons } from "./_lab/data/protocols";
import { networkingDocs } from "./_lab/docs/networkingDocs";
import { systemDesignDocs } from "./_lab/docs/systemDesignDocs";
import { endpoints } from "./api-lab/catalog";
import { ArtApi, ArtCards, ArtCluster, ArtPackets, ArtScale } from "./_home/Art";
import { CountUp } from "./_home/CountUp";
import { HomeHeader, type SearchItem } from "./_home/HomeHeader";
import "./_home/home.css";

export const metadata: Metadata = {
  title: "Ship It Today — Learn how systems and networks really work",
  description:
    "Interactive system design, a byte-level protocol explorer, an interview academy, an API lab and a backend scaling lab. Free, in your browser, and it works offline.",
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
  [
    "Endpoint reference",
    "/api-lab/reference",
    "Every endpoint of every service, checked against the code",
  ],
  ["Try a request", "/api-lab/try", "Send real requests, including SSE and WebSocket"],
];

const scalingLab: [string, string, string][] = [
  [
    "CPU cores and async",
    "/scaling-lab",
    "Cores, threads and event loops, with a live Fastify vs FastAPI simulator",
  ],
  [
    "AKS from 0 to 1M users",
    "/scaling-lab/aks",
    "A live React Flow map of backend, frontend, Celery and broker with the vertical breakpoint",
  ],
];

const topics = [
  "Load balancing",
  "Caching",
  "Sharding",
  "Consensus",
  "Message queues",
  "Rate limiting",
  "CDNs",
  "Replication",
  "Consistent hashing",
  "Observability",
  "Event sourcing",
  "CAP theorem",
  "Idempotency",
  "Backpressure",
  "Circuit breakers",
  "Rolling deploys",
  "TCP and TLS",
  "HTTP/2 and HTTP/3",
  "DNS",
  "WebSockets",
  "REST and webhooks",
  "Kubernetes autoscaling",
];

export default function Home() {
  const core = protocolLessons.filter((p) => p.group === "core").length;
  const app = protocolLessons.filter((p) => p.group === "application").length;
  const sec = protocolLessons.filter((p) => p.group === "security").length;

  // everything searchable from the header
  const items: SearchItem[] = [
    ...designCatalog.map((c) => ({
      title: c.title,
      href: c.href,
      group: "System design",
      meta: c.group,
    })),
    ...[
      ["Practice", "/system-design/practice"],
      ["Design Lab", "/system-design/design-lab"],
      ["Cheatsheets", "/system-design/cheatsheets"],
      ["Caching playbook", "/system-design/playbooks/caching"],
    ].map(([title, href]) => ({ title, href, group: "System design", meta: "tool" })),
    ...designDocsCatalog.map((c) => ({
      title: c.title,
      href: c.href,
      group: "Guide",
      meta: "System design",
    })),
    ...protocolCatalog.map((c) => ({
      title: c.title.split(" — ")[0] + " — " + (c.title.split(" — ")[1] ?? ""),
      href: c.href,
      group: "Protocol",
      meta: c.group,
    })),
    ...protocolDocsCatalog.map((c) => ({
      title: c.title,
      href: c.href,
      group: "Guide",
      meta: "Networking",
    })),
    ...academy.map(([title, href, meta]) => ({ title, href, group: "Academy", meta })),
    ...apiLab.map(([title, href, meta]) => ({ title, href, group: "API Lab", meta })),
    ...scalingLab.map(([title, href, meta]) => ({ title, href, group: "Scaling Lab", meta })),
    {
      title: "Attention Is All You Need, explained",
      href: "/transformer",
      group: "Transformer Lab",
      meta: "Self-attention, positional encoding, cosine vs dot product vs Euclidean, next-word prediction",
    },
  ];

  const lessons = designLessons.length + protocolLessons.length;
  const guides = systemDesignDocs.length + networkingDocs.length;

  return (
    <div className="hm">
      <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      <HomeHeader items={items} />

      <div role="main" id="top">
        {/* ───────── Hero ───────── */}
        <section className="hm-hero" aria-labelledby="h-hero">
          <div className="hm-hero-in">
            <div className="hm-hero-copy">
              <p className="hm-eyebrow">Interactive engineering curriculum</p>
              <h1 id="h-hero">
                Understand how systems, networks and APIs <em>actually work.</em>
              </h1>
              <p className="hm-lede">
                Step through architectures as diagrams, read protocol packets byte by byte, and call
                real APIs. Free, hands-on, and available offline.
              </p>
              <div className="hm-cta">
                <Link className="hm-btn primary" href="/system-design">
                  Start with system design
                </Link>
                <Link className="hm-btn" href="/protocols">
                  Explore networking
                </Link>
              </div>
              <ul className="hm-stats" aria-label="The site in numbers">
                <li>
                  <b>
                    <CountUp to={lessons} />
                  </b>
                  interactive lessons
                </li>
                <li>
                  <b>
                    <CountUp to={guides} />
                  </b>
                  written guides
                </li>
                <li>
                  <b>
                    <CountUp to={endpoints.length} />
                  </b>
                  live API endpoints
                </li>
              </ul>
            </div>

            <nav className="hm-paths" aria-label="Sections">
              <p className="hm-paths-title">Choose a section</p>
              <ul>
                {(
                  [
                    ["System design", "/system-design", "Architectures that scale, step by step"],
                    ["Networking", "/protocols", "Protocols and packets, byte by byte"],
                    ["Academy", "/learn", "High-level and low-level design, object design"],
                    ["API Lab", "/api-lab", "REST, public APIs and GenAI backends"],
                    ["Scaling Lab", "/scaling-lab", "CPU, async and Kubernetes capacity"],
                    [
                      "Transformer Lab",
                      "/transformer",
                      "Attention explained, animated, next-word prediction",
                    ],
                  ] as const
                ).map(([title, href, desc]) => (
                  <li key={href}>
                    <Link href={href}>
                      <span>
                        <b>{title}</b>
                        <small>{desc}</small>
                      </span>
                      <i aria-hidden="true">→</i>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="hm-hint">
                Press <kbd>/</kbd> to search everything
              </p>
            </nav>
          </div>
        </section>

        <section className="hm-topics" aria-label="Topics covered">
          <div className="hm-topics-in">
            <p>Topics covered</p>
            <ul>
              {topics.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </section>

        {/* ───────── System design ───────── */}
        <section className="hm-block hm-reveal" id="system-design" aria-labelledby="h-sd">
          <div className="hm-block-grid">
            <div>
              <div className="hm-block-head">
                <span className="hm-kicker">01 · System design</span>
                <h2 id="h-sd">
                  Design it. <em>Scale it.</em>
                </h2>
                <p>
                  A step-through course on how real architectures grow and fail, plus tools to
                  practise and written guides to go deeper.
                </p>
              </div>
              <ul className="hm-facts" aria-label="System design in numbers">
                <li>
                  <b>
                    <CountUp to={designLessons.length} />
                  </b>
                  lessons
                </li>
                <li>
                  <b>{designModules.length}</b>modules
                </li>
                <li>
                  <b>
                    <CountUp to={systemDesignDocs.length} />
                  </b>
                  guides
                </li>
                <li>
                  <b>
                    <CountUp to={questions.length} />
                  </b>
                  questions
                </li>
              </ul>
            </div>
            <ArtScale />
          </div>
          <div className="hm-links">
            {(
              [
                [
                  "The course",
                  "/system-design",
                  `${designLessons.length} interactive lessons from one server to whole systems.`,
                  "Start learning",
                ],
                [
                  "Practice",
                  "/system-design/practice",
                  `${questions.length} questions across every module with instant explanations.`,
                  "Test yourself",
                ],
                [
                  "Design Lab",
                  "/system-design/design-lab",
                  "Move sliders and toggle components; watch the architecture and numbers respond.",
                  "Size a system",
                ],
                [
                  "Cheatsheets",
                  "/system-design/cheatsheets",
                  "Latency numbers, capacity rules, availability maths and patterns.",
                  "Open reference",
                ],
                [
                  "Caching playbook",
                  "/system-design/playbooks/caching",
                  "12 caching strategies with animated flows, live eviction simulators and tested TypeScript.",
                  "Watch it work",
                ],
                [
                  "Written guides",
                  "/system-design/docs",
                  `${systemDesignDocs.length} in-depth articles, including security and defence in depth.`,
                  "Read the guides",
                ],
              ] as const
            ).map(([t, h, d, c], i) => (
              <Link key={h} href={h} className="hm-link" style={{ ["--i" as string]: i }}>
                <b>{t}</b>
                <p>{d}</p>
                <span>{c} →</span>
              </Link>
            ))}
          </div>
          <p className="hm-modules">
            <b>Modules:</b> {designModules.join(" · ")}
          </p>
        </section>

        {/* ───────── Networking ───────── */}
        <section className="hm-block net hm-reveal" id="networking" aria-labelledby="h-net">
          <div className="hm-block-grid">
            <div>
              <div className="hm-block-head">
                <span className="hm-kicker">02 · Networking</span>
                <h2 id="h-net">
                  Watch the internet <em>work.</em>
                </h2>
                <p>
                  An explorer that animates packets across a network and decodes each one, with
                  byte-by-byte guides to the headers that run the internet.
                </p>
              </div>
              <ul className="hm-facts" aria-label="Networking in numbers">
                <li>
                  <b>
                    <CountUp to={protocolLessons.length} />
                  </b>
                  protocols
                </li>
                <li>
                  <b>{core}</b>core
                </li>
                <li>
                  <b>{app}</b>application
                </li>
                <li>
                  <b>{sec}</b>security
                </li>
                <li>
                  <b>
                    <CountUp to={networkingDocs.length} />
                  </b>
                  byte-by-byte guides
                </li>
              </ul>
            </div>
            <ArtPackets />
          </div>
          <div className="hm-links">
            {(
              [
                [
                  "Protocol explorer",
                  "/protocols",
                  "Network and sequence views, a packet table, and a hex decoder. Filter by OSI layer.",
                  "Explore protocols",
                ],
                [
                  "Byte-by-byte guides",
                  "/protocols/docs",
                  "Ethernet, IPv4, TCP, DNS, HTTP and TLS dissected field by field, with real checksums.",
                  "Read the guides",
                ],
                [
                  "Start with TCP",
                  "/protocols/tcp",
                  "The three-way handshake, sequence numbers and teardown, decoded.",
                  "Open TCP",
                ],
                [
                  "Start with TLS",
                  "/protocols/tls",
                  "A ClientHello field by field, then the one-round-trip handshake.",
                  "Open TLS",
                ],
              ] as const
            ).map(([t, h, d, c], i) => (
              <Link key={h} href={h} className="hm-link" style={{ ["--i" as string]: i }}>
                <b>{t}</b>
                <p>{d}</p>
                <span>{c} →</span>
              </Link>
            ))}
          </div>
        </section>

        {/* ───────── Academy ───────── */}
        <section className="hm-block academy hm-reveal" id="academy" aria-labelledby="h-ac">
          <div className="hm-block-grid">
            <div className="hm-block-head">
              <span className="hm-kicker">03 · Interview academy</span>
              <h2 id="h-ac">
                Go <em>deeper.</em>
              </h2>
              <p>
                The original design-interview tracks: architecture case studies, object design,
                diagrams, patterns and data systems.
              </p>
            </div>
            <ArtCards />
          </div>
          <div className="hm-grid">
            {academy.map(([title, href, desc], i) => (
              <Link key={href} href={href} className="hm-tile" style={{ ["--i" as string]: i }}>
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
        <section className="hm-block apilab hm-reveal" id="api-lab" aria-labelledby="h-api">
          <div className="hm-block-grid">
            <div className="hm-block-head">
              <span className="hm-kicker">04 · API Lab</span>
              <h2 id="h-api">
                Build it. <em>Call it.</em>
              </h2>
              <p>
                Everything API-related, kept apart from the academy: playgrounds, the four services
                behind them, a reference and a live request runner.
              </p>
            </div>
            <ArtApi />
          </div>
          <div className="hm-grid">
            {apiLab.map(([title, href, desc], i) => (
              <Link key={href} href={href} className="hm-tile" style={{ ["--i" as string]: i }}>
                <b>{title}</b>
                <p>{desc}</p>
              </Link>
            ))}
          </div>
          <p className="hm-more">
            <Link href="/api-lab">Open the API Lab →</Link>
          </p>
        </section>

        {/* ───────── Scaling Lab ───────── */}
        <section className="hm-block scalelab hm-reveal" id="scaling-lab" aria-labelledby="h-scale">
          <div className="hm-block-grid">
            <div className="hm-block-head">
              <span className="hm-kicker">05 · Scaling Lab</span>
              <h2 id="h-scale">
                Scale it. <em>Watch the CPU.</em>
              </h2>
              <p>
                How a core, a thread and an event loop really serve requests, where Fastify and
                FastAPI hit their ceilings, and a live Azure Kubernetes map from zero to a million
                users with the vertical breakpoint marked.
              </p>
            </div>
            <ArtCluster />
          </div>
          <div className="hm-grid">
            {scalingLab.map(([title, href, desc], i) => (
              <Link key={href} href={href} className="hm-tile" style={{ ["--i" as string]: i }}>
                <b>{title}</b>
                <p>{desc}</p>
              </Link>
            ))}
          </div>
          <p className="hm-more">
            <Link href="/scaling-lab">Open the Scaling Lab →</Link>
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
            <Link href="/system-design/playbooks">Playbooks</Link>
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
          <nav aria-label="Scaling Lab pages">
            <h3>Scaling Lab</h3>
            {scalingLab.map(([t, h]) => (
              <Link key={h} href={h}>
                {t}
              </Link>
            ))}
          </nav>
          <nav aria-label="More pages">
            <h3>More</h3>
            <Link href="/transformer">Transformer Lab</Link>
            <Link href="/world">World map</Link>
          </nav>
        </div>
        <p className="hm-fine">
          Built to be read, stepped through and kept offline. Progress is saved in your browser
          only.
        </p>
        <a href="#top" className="hm-top-link">
          Back to top ↑
        </a>
      </footer>
    </div>
  );
}
