# Ship It Today

An animated, interactive engineering world for learning high-level design, low-level design, APIs, databases, cloud infrastructure, Docker, Kubernetes, Kafka, queues, sharding, observability, and design patterns by doing.

## What is included

- **System Design** (`/system-design`): a 40-lesson interactive course with Practice, Design Lab and Cheatsheets
- **Protocol Explorer** (`/protocols`): 40 protocols with network and sequence views, a packet table and a byte-level decoder, plus OSI filter, diagram-only and fullscreen modes
- Interactive capacity lab with live traffic, replica, cache, utilization, and p95-latency predictions
- REST, GraphQL, and WebSocket API dojo with animated request flow
- GenAI backend studio covering AI gateways, RAG, streaming, tool execution, semantic caching, fallbacks, safety, evaluation, and cost controls
- A 49-page visual academy with separate HLD case studies, LLD exercises, Python OOD interviews, UML/DFD/ERD lessons, REST API deep dives, and Netflix/Tinder/Zomato designs
- Eleven original Python + FastAPI OOD labs covering requirements, invariants, class responsibilities, patterns, endpoints, and concurrency tests
- A 69-endpoint public API world covering public data, auth, ecommerce, todos, social, media uploads, and kitchen-sink HTTP behavior
- Twelve original data-intensive systems chapters covering storage engines, replication, partitioning, transactions, consensus, batch, and streams
- Seven dedicated REST method playgrounds for GET, POST, PUT, PATCH, DELETE, HEAD, and OPTIONS
- Animated architecture players with play, pause, replay, highlighted stages, code examples, and chapter navigation
- Scroll-triggered reveals, live architecture flows, and dependency-free performance graphs
- Guided HLD, LLD, cloud, and data-engineering mission tracks
- Production-minded Fastify API with validation, request IDs, structured errors, and tests
- Responsive UI, reduced-motion support, and GPU-friendly animation primitives
- Detailed architecture and scaling notes in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md)

## Stack

- Web: Next.js 16, React 19, TypeScript, CSS
- APIs: Fastify + TypeScript and FastAPI + Python
- Uploads: streaming multipart handling with type and size limits
- Hosting: Vercel (web) with a standalone Fastify service ready for container hosting
- Testing: Node test runner and Fastify injection

## Run locally

Requires Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

In a second terminal, start the learning API:

```bash
npm run api:dev
```

Web runs at `http://localhost:3000`; the API defaults to `http://localhost:4000`.

The equivalent FastAPI learning service lives in `apps/fastapi`:

```bash
cd apps/fastapi
python -m venv .venv
# Activate the virtual environment, then:
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

## Quality checks

```bash
npm run build
npm run lint
npm run api:test
```

## API examples

```bash
curl http://localhost:4000/health
curl http://localhost:4000/api/v1/courses
curl -X POST http://localhost:4000/api/v1/simulations/capacity \
  -H "content-type: application/json" \
  -d '{"requestsPerSecond":4200,"replicas":4,"cacheEnabled":true}'
curl -X POST http://localhost:4000/api/v1/ai/inference \
  -H "content-type: application/json" \
  -d '{"prompt":"Design a global feed","model":"quality","useRag":true,"maxTokens":1200}'
curl -X POST http://localhost:4000/api/v1/public-lab/execute \
  -H "content-type: application/json" \
  -d '{"method":"POST","path":"/api/v1/todos","body":{"title":"Ship it"}}'
curl -X POST http://localhost:4000/api/v1/public-lab/images \
  -F "image=@./example.png"

# FastAPI OOD lab (when apps/fastapi is running on port 8000)
curl http://localhost:8000/api/v1/ood/scenarios
curl -X POST http://localhost:8000/api/v1/ood/scenarios/parking-lot/commands \
  -H "content-type: application/json" \
  -d '{"command":"enter","payload":{"vehicle_id":"car-42"},"idempotency_key":"entry-000042"}'
```

## Repository structure

```text
app/                    Next.js UI, learning routes, and global motion system
  learn/                Academy hubs and statically generated lesson pages
apps/api/src/           Fastify application
  modules/              Feature-owned routes
  plugins/              Cross-cutting behavior
apps/api/test/          API integration tests
apps/fastapi/           Equivalent FastAPI learning service
docs/                   Architecture and operational guidance
public/                 Static assets
```

## Production roadmap

The demo API intentionally uses in-memory course data. For production, add Postgres behind a repository layer, Redis for cached reads and rate limiting, Kafka for domain events, OpenTelemetry traces, and Kubernetes health/readiness probes. Keep secrets in the deployment platform, never in the repository.

## License

MIT

## Site structure

| Route | What it is |
| --- | --- |
| `/` | The landing page: an animated hero with a live architecture diagram, a rotating headline, a topic marquee, four clearly separated sections, ⌘K search across the whole site, a theme toggle and a full site map |
| `/system-design` | 40-lesson interactive course, plus `/practice`, `/design-lab`, `/cheatsheets`, `/docs` (12 written guides) and `/playbooks/caching` (12 caching strategies: animated flows, eviction simulators, tested TypeScript in `app/_lab/playbooks/caching/snippets`) |
| `/protocols` | 40-protocol explorer, plus `/docs` (10 byte-by-byte networking guides) |
| `/learn/*` | **Academy**: design-interview and data tracks (HLD, LLD, OOD, diagrams, patterns, data-intensive systems) |
| `/api-lab/*` | **API Lab**: REST, public APIs, GenAI and RustGIS playgrounds, the trading lab, an endpoint reference and a live request runner |
| `/world` | The original world map home page |

**Home and Back everywhere.** Every page has a Back button and a Home icon in its top bar (`app/_shared/HomeBack.tsx`). Back returns to the previous page of this site and, when you arrived directly, goes to the landing page instead. The 404 and error pages have them too.

The four sections are deliberately separate. Each has its own navigation, and the academy and the API Lab link to each other but never share a nav. The API tracks used to live under `/learn`; the old URLs (`/learn/apis`, `/learn/public-apis`, `/learn/genai`, `/learn/rustgis`) redirect permanently to `/api-lab/*`.

## System Design and Protocol Explorer

Two separate products, each with its own shell, navigation and branding, built on one shared engine in `app/_lab`:

- **`/system-design`**: 22 step-through lessons in 9 modules (foundations, scaling, data and storage, communication, reliability, architecture, security, shipping, whole systems; the last three are still to come). Includes **Practice** (a saved quiz), **Design Lab** (a live capacity simulator that redraws the architecture as you toggle building blocks) and **Cheatsheets**.
- **`/protocols`**: Core (Ethernet, ARP, IP, IPv6, ICMP, IGMP, UDP, TCP, QUIC, DHCP, DNS, NTP, BGP, PPPoE), application (HTTP, WebSocket, WebRTC, SIP, RTSP, RTMP, DoH, SMTP, POP3, IMAP, FTP, SMB, proxies, captive portals, Modbus, SOCKS5) and security (TLS, HTTPS, SSH, Wi-Fi, WPA3, RADIUS and 802.1X, DNSSEC, WireGuard, IPsec). Filter by group or OSI layer, view as a network or sequence diagram, and open any packet to read its bytes field by field. Packet bytes, lengths and checksums are computed in `app/_lab/bytes.ts` and verified by `npm run lab:test`.
- **Written guides:** `/system-design/docs` covers scaling, load balancing, caching, databases, messaging, API design, rate limiting, consistency, failure, security and defence in depth, and an interview framework. `/protocols/docs` breaks down the Ethernet frame, IPv4 header, TCP, UDP and DNS, HTTP/1.1 and HTTP/2, and the TLS 1.3 ClientHello byte by byte, with real checksums that tests verify. Guides are plain data (`app/_lab/docs`) rendered as static pages.
- **Modes and shortcuts:** diagram-only (`d`), protocol list toggle (`l`), fullscreen (`f`), shortcuts (`?`), search (`/` or `⌘K`), step with `←` `→`, play with `space`.
- **Languages:** the interface is available in 11 languages including right-to-left Arabic and Hebrew. Lesson prose is English for now.
- The earlier `/lab` URLs redirect permanently to the new routes.

### Browser caching

| Layer | What | How |
| --- | --- | --- |
| HTTP | Lesson pages | `s-maxage` + `stale-while-revalidate` (see `next.config.ts`) |
| HTTP | `/sw.js`, manifests, icons | `must-revalidate`, one day, and immutable respectively |
| Service worker | `/_next/static/*` | cache-first (content-hashed, safe forever) |
| Service worker | Lesson documents | stale-while-revalidate, warmed for every lesson after first load |
| Service worker | RSC payloads | network-first with a 4 s timeout, cache fallback |
| In app | Route code and data | every lesson route is prefetched when the browser is idle |
| In app | Progress, theme, speed, language, quiz answers | `localStorage` through `useSyncExternalStore` (`app/_lab/store.ts`) |

The service worker (`app/sw.js/route.ts`) is generated at build time with a per-deploy cache version, so a release never serves chunks from an older build. It only registers in production.

## API Lab and the services behind it

| Port | Service | Run it |
| --- | --- | --- |
| 3000 | This website and its route handlers | `npm run dev` |
| 4000 | Fastify learning API (`apps/api`) | `npm run api:dev` |
| 4100 | RustGIS (`apps/rustgis`) | `cd apps/rustgis && cargo run` |
| 4200 | FastAPI lab service (`apps/fastapi`) | `cd apps/fastapi && uvicorn main:app --reload --port 4200` |

All four can run together. Browsers may call the services from the origin set in `CORS_ORIGIN` (default `http://localhost:3000`).

**One error contract.** Every service fails the same way, so a client needs a single error handler:

```json
{ "error": { "code": "COURSE_NOT_FOUND", "message": "Course does not exist", "requestId": "req-1" } }
```

**Reference and runner.** `/api-lab/reference` documents all 31 endpoints and `/api-lab/try` sends real requests, including live server-sent events and WebSocket frames. The reference is generated from `app/api-lab/catalog.ts`, and `tests/api-catalog.test.ts` fails if it ever disagrees with the routes the code actually declares.

**Tests.** `npm run lab:test` (lessons, packets, docs, API catalog), `npm run api:test` (Fastify, including real-socket streaming), `npm run pyapi:test` (FastAPI) and `cargo check` in `apps/rustgis`.
