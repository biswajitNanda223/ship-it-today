/* The single source of truth for the API Lab's reference and "Try it" runner.
   tests/api-catalog.test.ts checks every entry against the real route definitions, so this cannot drift. */

export type ServiceId = "site" | "fastify" | "fastapi" | "rust";
export type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE" | "WS";
export type Kind = "json" | "sse" | "ws" | "multipart";

export interface Service {
  id: ServiceId;
  name: string;
  tech: string;
  blurb: string;
  /** default base URL; the in-site routes use the page's own origin */
  base: string;
  run: string[];
  source: string;
  docs?: string;
}

export interface Endpoint {
  service: ServiceId;
  method: Method;
  /** exactly as the service declares it, including any prefix and parameter syntax */
  path: string;
  summary: string;
  kind: Kind;
  /** example request body (JSON text) or a note for multipart */
  request?: string;
  response: string;
  status: string;
  errors?: [string, string][];
  notes?: string[];
}

export const services: Service[] = [
  {
    id: "site",
    name: "Site route handlers",
    tech: "Next.js",
    blurb: "Runs inside this website, so it works here with no setup. It powers the RustGIS playground.",
    base: "",
    run: ["npm run dev   # http://localhost:3000"],
    source: "app/api/rustgis/nearby/route.ts",
  },
  {
    id: "fastify",
    name: "Learning API",
    tech: "Fastify · TypeScript",
    blurb: "Courses, a capacity simulator, GenAI transports (JSON, SSE, WebSocket, background jobs) and the public API lab.",
    base: "http://localhost:4000",
    run: ["npm run api:dev   # http://localhost:4000", "CORS_ORIGIN=http://localhost:3000   # origin allowed to call it from a browser"],
    source: "apps/api",
  },
  {
    id: "fastapi",
    name: "Python lab service",
    tech: "FastAPI · Pydantic",
    blurb: "Eleven object-oriented design scenarios, the public API lab and the same GenAI transports, with generated OpenAPI docs.",
    base: "http://localhost:4200",
    run: ["cd apps/fastapi && python -m venv .venv && . .venv/bin/activate", "pip install -r requirements.txt", "uvicorn main:app --reload --port 4200"],
    source: "apps/fastapi",
    docs: "/docs",
  },
  {
    id: "rust",
    name: "RustGIS",
    tech: "Rust · axum · rstar",
    blurb: "A spatial index (R-tree) answering nearest-place queries with haversine distance.",
    base: "http://localhost:4100",
    run: ["cd apps/rustgis && cargo run   # http://localhost:4100", "docker build -t ship-it-rustgis . && docker run -p 4100:4100 ship-it-rustgis"],
    source: "apps/rustgis",
  },
];

const nearbyReq = `{
  "latitude": 12.9716,
  "longitude": 77.5946,
  "radiusKm": 4,
  "categories": ["transit", "hospital"],
  "limit": 5
}`;
const nearbyRes = `{
  "data": {
    "origin": { "latitude": 12.9716, "longitude": 77.5946 },
    "radiusKm": 4,
    "matches": [
      { "id": "cubbon", "name": "Cubbon Workspace", "category": "workspace",
        "latitude": 12.9763, "longitude": 77.5929, "distanceKm": 0.554 }
    ]
  },
  "meta": { "engine": "rust-rstar", "distance": "haversine", "candidates": 10, "returned": 1, "elapsedMs": 0.04 }
}`;
const nearbyErrors: [string, string][] = [
  ["400 INVALID_LATITUDE", "Latitude must be -90..90"],
  ["400 INVALID_LONGITUDE", "Longitude must be -180..180"],
  ["400 INVALID_RADIUS", "Radius must be greater than 0 and at most 50 km"],
];
const inferenceReq = `{
  "prompt": "Explain consistent hashing",
  "model": "quality",
  "useRag": true,
  "maxTokens": 512
}`;
const inferenceRes = `{
  "data": {
    "requestId": "req-1",
    "route": "quality",
    "stream": false,
    "inputTokens": 7,
    "maxTokens": 512,
    "retrievedChunks": 4,
    "estimatedLatencyMs": 1065,
    "estimatedCostUsd": 0.00104,
    "safety": "passed"
  }
}`;
const pyInferenceReq = `{
  "prompt": "Explain consistent hashing",
  "model": "quality",
  "use_rag": true,
  "max_tokens": 512
}`;
const sseStream = `event: response.created
data: {"requestId":"req-1","model":"gemini-style"}

event: content.delta
data: {"text":"A scalable GenAI backend "}

event: tool.call
data: {"name":"search_architecture","arguments":{"limit":4}}

event: response.completed
data: {"finishReason":"stop","usage":{"input":18,"output":31}}`;
const jobRes = `{
  "data": { "id": "job_1a2b3c4d", "status": "queued", "progress": 0, "prompt": "Generate a migration plan" },
  "links": { "status": "/api/v1/ai/jobs/job_1a2b3c4d" }
}`;
const catalogRes = `{
  "success": true,
  "message": "Public API learning catalog",
  "data": { "lanes": ["public", "authentication", "ecommerce", "todos", "social", "files", "http"], "framework": "fastify" }
}`;
const executeReq = `{
  "method": "PATCH",
  "path": "/todos/todo_42",
  "payload": { "completed": true }
}`;
const executeRes = `{
  "success": true,
  "message": "PATCH simulation completed",
  "data": { "path": "/todos/todo_42", "payload": { "completed": true }, "requestId": "req-1", "processedBy": "fastify" }
}`;
const imageRes = `{
  "success": true,
  "message": "Image accepted",
  "data": { "id": "img_req-1", "filename": "photo.png", "mimetype": "image/png", "size": 20480 }
}`;
const wsNote = ["Open a WebSocket, send any text frame, and read the replies. Use the Try it page, or: npx wscat -c ws://localhost:4000/api/v1/ai/realtime"];

export const endpoints: Endpoint[] = [
  /* ── site ── */
  { service: "site", method: "POST", path: "/api/rustgis/nearby", summary: "Nearest places to a point, within a radius, filtered by category.", kind: "json", request: nearbyReq, response: nearbyRes.replace("rust-rstar", "rustgis-compatible-rstar"), status: "200", errors: nearbyErrors, notes: ["Same request and response shape as the Rust service, so the playground can talk to either."] },

  /* ── fastify ── */
  { service: "fastify", method: "GET", path: "/health", summary: "Liveness check.", kind: "json", response: `{ "status": "ok", "timestamp": "2026-11-30T12:00:00.000Z" }`, status: "200" },
  { service: "fastify", method: "GET", path: "/api/v1/courses", summary: "List the course catalogue.", kind: "json", response: `{ "data": [ { "id": "...", "title": "...", "level": "advanced", "lessons": 12, "topics": ["Docker"] } ], "meta": { "total": 4 } }`, status: "200" },
  { service: "fastify", method: "GET", path: "/api/v1/courses/:id", summary: "Fetch one course.", kind: "json", response: `{ "data": { "id": "...", "title": "..." } }`, status: "200", errors: [["404 COURSE_NOT_FOUND", "Course does not exist"]] },
  { service: "fastify", method: "POST", path: "/api/v1/simulations/capacity", summary: "Predict capacity, utilisation and p95 latency for a replica count.", kind: "json", request: `{ "requestsPerSecond": 4000, "replicas": 4, "cacheEnabled": true }`, response: `{ "data": { "capacity": 13340, "utilization": 30, "p95LatencyMs": 26, "status": "healthy" } }`, status: "200", errors: [["400", "Validation failed: requestsPerSecond ≥ 1, replicas 1–100"]] },
  { service: "fastify", method: "POST", path: "/api/v1/ai/inference", summary: "Route a prompt and estimate latency, tokens and cost (non-streaming).", kind: "json", request: inferenceReq, response: inferenceRes, status: "200", errors: [["400", "prompt required (1–4000 chars); maxTokens 16–4096"]] },
  { service: "fastify", method: "POST", path: "/api/v1/ai/stream", summary: "Stream a response as typed server-sent events.", kind: "sse", request: inferenceReq, response: sseStream, status: "200 text/event-stream", notes: ["Events: response.created, content.delta, tool.call, tool.result, response.completed."] },
  { service: "fastify", method: "WS", path: "/api/v1/ai/realtime", summary: "Bidirectional session over WebSocket.", kind: "ws", response: `{"type":"session.created","transport":"websocket"}\n{"type":"input.accepted","bytes":5}\n{"type":"response.delta","text":"..."}\n{"type":"response.completed"}`, status: "101 Switching Protocols", notes: wsNote },
  { service: "fastify", method: "POST", path: "/api/v1/ai/jobs", summary: "Start a background generation job.", kind: "json", request: `{ "prompt": "Generate a migration plan" }`, response: jobRes, status: "202", notes: ["Poll the status link, or subscribe to its events stream. Jobs are held in memory for 60 seconds."] },
  { service: "fastify", method: "GET", path: "/api/v1/ai/jobs/:jobId", summary: "Job status and result.", kind: "json", response: `{ "data": { "id": "job_1a2b3c4d", "status": "completed", "progress": 100, "result": "..." } }`, status: "200", errors: [["404 JOB_NOT_FOUND", "Generation job not found"]] },
  { service: "fastify", method: "GET", path: "/api/v1/ai/jobs/:jobId/events", summary: "Stream a job's progress as server-sent events.", kind: "sse", response: `event: job.connected\ndata: {"jobId":"job_1a2b3c4d"}\n\nevent: job.running\ndata: {"jobId":"job_1a2b3c4d","progress":45}\n\nevent: job.completed\ndata: {"jobId":"job_1a2b3c4d","progress":100,"result":"..."}`, status: "200 text/event-stream", errors: [["404 JOB_NOT_FOUND", "Generation job not found"]] },
  { service: "fastify", method: "DELETE", path: "/api/v1/ai/jobs/:jobId", summary: "Cancel a job.", kind: "json", response: `{ "data": { "id": "job_1a2b3c4d", "status": "cancelled", "progress": 0 } }`, status: "202", errors: [["404 JOB_NOT_FOUND", "Generation job not found"]] },
  { service: "fastify", method: "POST", path: "/api/v1/ai/documents/stream", summary: "Stream per-page progress while 'processing' a document.", kind: "sse", request: `{ "documentId": "doc_42", "pages": [1, 2, 3] }`, response: `event: document.started\ndata: {"documentId":"doc_42","pageCount":3}\n\nevent: page.completed\ndata: {"documentId":"doc_42","page":1,"index":0,"chunks":4}\n\nevent: document.completed\ndata: {"documentId":"doc_42","processedPages":3}`, status: "200 text/event-stream", errors: [["400", "pages: 1–50 unique positive integers"]] },
  { service: "fastify", method: "POST", path: "/api/v1/ai/search/proximity", summary: "Rank documents by cosine distance to a query.", kind: "json", request: `{ "query": "background work", "limit": 3, "maxDistance": 0.3 }`, response: `{ "data": { "query": "background work", "metric": "cosine_distance", "matches": [ { "id": "doc_async_jobs", "title": "Durable background jobs", "distance": 0.08, "score": 0.92 } ] } }`, status: "200", errors: [["400", "query 2–500 chars; limit 1–20; maxDistance 0–1"]] },
  { service: "fastify", method: "GET", path: "/api/v1/public-lab/catalog", summary: "The public API lab lanes.", kind: "json", response: catalogRes, status: "200" },
  { service: "fastify", method: "POST", path: "/api/v1/public-lab/execute", summary: "Run a simulated request and see how the API processed it.", kind: "json", request: executeReq, response: executeRes, status: "200", errors: [["400", "method must be one of GET POST PUT PATCH DELETE HEAD OPTIONS; path 1–180 chars"]] },
  { service: "fastify", method: "POST", path: "/api/v1/public-lab/images", summary: "Upload an image (multipart, max 5 MB).", kind: "multipart", request: "multipart/form-data with one image file", response: imageRes, status: "201", errors: [["415", "An image file is required"]], notes: ["curl -F image=@photo.png http://localhost:4000/api/v1/public-lab/images"] },

  /* ── fastapi ── */
  { service: "fastapi", method: "GET", path: "/health", summary: "Liveness check.", kind: "json", response: `{ "status": "ready", "framework": "fastapi" }`, status: "200" },
  { service: "fastapi", method: "GET", path: "/api/v1/public-lab/catalog", summary: "The public API lab lanes.", kind: "json", response: catalogRes.replace("fastify", "fastapi"), status: "200" },
  { service: "fastapi", method: "POST", path: "/api/v1/public-lab/execute", summary: "Run a simulated request.", kind: "json", request: executeReq, response: executeRes.replace('"requestId": "req-1", ', "").replace("fastify", "fastapi"), status: "200", errors: [["422 VALIDATION_FAILED", "Invalid method or path"]] },
  { service: "fastapi", method: "POST", path: "/api/v1/public-lab/images", summary: "Upload an image (multipart, max 5 MB).", kind: "multipart", request: "multipart/form-data with one image file", response: imageRes.replace('"id": "img_req-1", ', ""), status: "201", errors: [["415 UNSUPPORTED_MEDIA_TYPE", "An image file is required"], ["413 PAYLOAD_TOO_LARGE", "Image exceeds 5 MB"]] },
  { service: "fastapi", method: "GET", path: "/api/v1/ood/scenarios", summary: "The eleven object-oriented design scenarios.", kind: "json", response: `{ "data": [ { "slug": "parking-lot", "title": "Parking lot", "entities": ["ParkingLot", "..."], "patterns": ["Strategy", "..."], "commands": ["enter", "exit"] } ], "meta": { "framework": "fastapi", "count": 11 } }`, status: "200" },
  { service: "fastapi", method: "GET", path: "/api/v1/ood/scenarios/{slug}", summary: "One scenario's entities, patterns and commands.", kind: "json", response: `{ "data": { "slug": "parking-lot", "title": "Parking lot", "commands": ["enter", "exit"] } }`, status: "200", errors: [["404 NOT_FOUND", "OOD scenario not found"]] },
  { service: "fastapi", method: "POST", path: "/api/v1/ood/scenarios/{slug}/commands", summary: "Execute a domain command and see the layered trace.", kind: "json", request: `{\n  "command": "enter",\n  "payload": { "vehicle_id": "car-42" },\n  "idempotency_key": "entry-000042"\n}`, response: `{\n  "data": { "status": "accepted", "scenario": "parking-lot", "command": "enter", "traceId": "ood_1a2b3c4d5e" },\n  "trace": [\n    { "stage": "http", "component": "FastAPI router", "status": "validated" },\n    { "stage": "application", "component": "command handler", "status": "accepted" },\n    { "stage": "domain", "component": "ParkingLot", "status": "evaluated" },\n    { "stage": "persistence", "component": "repository port", "status": "simulated" }\n  ]\n}`, status: "202", errors: [["404 NOT_FOUND", "OOD scenario not found"], ["422 UNPROCESSABLE_ENTITY", "Unsupported command for this scenario"], ["422 VALIDATION_FAILED", "idempotency_key must be 8–120 characters"]] },
  { service: "fastapi", method: "POST", path: "/api/v1/ai/inference", summary: "Route a prompt (non-streaming).", kind: "json", request: pyInferenceReq, response: `{ "data": { "route": "quality", "stream": false, "retrievedChunks": 4, "maxTokens": 512, "safety": "passed" } }`, status: "200", errors: [["422 VALIDATION_FAILED", "prompt 1–4000 chars; max_tokens 16–4096"]], notes: ["Python naming: use_rag and max_tokens (the Fastify service uses useRag and maxTokens)."] },
  { service: "fastapi", method: "POST", path: "/api/v1/ai/stream", summary: "Stream a response as typed server-sent events.", kind: "sse", request: pyInferenceReq, response: sseStream, status: "200 text/event-stream" },
  { service: "fastapi", method: "WS", path: "/api/v1/ai/realtime", summary: "Bidirectional session over WebSocket.", kind: "ws", response: `{"type":"session.created","transport":"websocket"}\n{"type":"input.accepted","bytes":5}\n{"type":"response.delta","text":"..."}`, status: "101 Switching Protocols", notes: wsNote.map((n) => n.replace("4000", "4200")) },
  { service: "fastapi", method: "POST", path: "/api/v1/ai/jobs", summary: "Start a background generation job.", kind: "json", request: `{ "prompt": "Generate a migration plan", "model": "fast" }`, response: jobRes, status: "202" },
  { service: "fastapi", method: "GET", path: "/api/v1/ai/jobs/{job_id}", summary: "Job status and result.", kind: "json", response: `{ "data": { "id": "job_1a2b3c4d", "status": "completed", "progress": 100, "result": "..." } }`, status: "200", errors: [["404 NOT_FOUND", "Generation job not found"]] },
  { service: "fastapi", method: "DELETE", path: "/api/v1/ai/jobs/{job_id}", summary: "Cancel a job.", kind: "json", response: `{ "data": { "id": "job_1a2b3c4d", "status": "cancelled", "progress": 0 } }`, status: "202", errors: [["404 NOT_FOUND", "Generation job not found"]] },

  /* ── rust ── */
  { service: "rust", method: "POST", path: "/api/v1/gis/nearby", summary: "Nearest places via an R-tree index and haversine distance.", kind: "json", request: nearbyReq, response: nearbyRes, status: "200", errors: nearbyErrors, notes: ["Defaults to 10 results (maximum 20). CORS is permissive."] },
];

export const errorContract = `{
  "error": {
    "code": "COURSE_NOT_FOUND",
    "message": "Course does not exist",
    "requestId": "req-1"
  }
}`;

export const methodTone: Record<Method, string> = { GET: "get", POST: "post", PUT: "put", PATCH: "patch", DELETE: "delete", WS: "ws" };
export const endpointKey = (e: Pick<Endpoint, "service" | "method" | "path">) => `${e.service} ${e.method} ${e.path}`;
