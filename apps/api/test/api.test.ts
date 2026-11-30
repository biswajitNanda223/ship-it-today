import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import test from "node:test";
import { buildApp } from "../src/app.js";

test("health endpoint reports ready", async () => {
  const app = buildApp();
  const response = await app.inject({ method: "GET", url: "/health" });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().status, "ok");
  await app.close();
});

test("capacity simulator returns a prediction", async () => {
  const app = buildApp();
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/simulations/capacity",
    payload: { requestsPerSecond: 4000, replicas: 4, cacheEnabled: true },
  });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.status, "healthy");
  await app.close();
});

test("GenAI inference simulator returns routing metrics", async () => {
  const app = buildApp();
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/ai/inference",
    payload: { prompt: "Explain consistent hashing", model: "quality", useRag: true },
  });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.retrievedChunks, 4);
  assert.equal(response.json().data.route, "quality");
  await app.close();
});

test("GenAI background jobs return a status resource", async () => {
  const app = buildApp();
  const created = await app.inject({
    method: "POST",
    url: "/api/v1/ai/jobs",
    payload: { prompt: "Generate a migration plan" },
  });
  assert.equal(created.statusCode, 202);
  const jobId = created.json().data.id;
  const status = await app.inject({
    method: "GET",
    url: `/api/v1/ai/jobs/${jobId}`,
  });
  assert.equal(status.statusCode, 200);
  assert.equal(status.json().data.status, "queued");
  await app.close();
});

test("proximity search filters and ranks vector matches", async () => {
  const app = buildApp();
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/ai/search/proximity",
    payload: { query: "background work", limit: 2, maxDistance: 0.2 },
  });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.matches.length, 2);
  assert.ok(response.json().data.matches[0].score > response.json().data.matches[1].score);
  await app.close();
});

test("public API lab executes a typed request simulation", async () => {
  const app = buildApp();
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/public-lab/execute",
    payload: { method: "PATCH", path: "/todos/todo_42", payload: { completed: true } },
  });
  assert.equal(response.statusCode, 200);
  assert.equal(response.json().data.processedBy, "fastify");
  await app.close();
});

test("errors share one contract: { error: { code, message } }", async () => {
  const app = buildApp();
  const missing = await app.inject({ method: "GET", url: "/api/v1/courses/nope" });
  assert.equal(missing.statusCode, 404);
  assert.equal(missing.json().error.code, "COURSE_NOT_FOUND");
  assert.ok(missing.json().error.requestId);

  const invalid = await app.inject({ method: "POST", url: "/api/v1/ai/inference", payload: { prompt: "" } });
  assert.equal(invalid.statusCode, 400);
  assert.equal(typeof invalid.json().error.code, "string");
  assert.equal(typeof invalid.json().error.message, "string");

  const job = await app.inject({ method: "DELETE", url: "/api/v1/ai/jobs/job_missing" });
  assert.equal(job.statusCode, 404);
  assert.equal(job.json().error.code, "JOB_NOT_FOUND");
  await app.close();
});

test("server-sent event streams really stream over a socket, with CORS headers", async () => {
  // inject() cannot catch this: it needs a real connection, where a premature 'close' would silence the stream
  const app = buildApp();
  await app.listen({ port: 0, host: "127.0.0.1" });
  const { port } = app.server.address() as AddressInfo;
  const response = await fetch(`http://127.0.0.1:${port}/api/v1/ai/stream`, {
    method: "POST",
    headers: { origin: "http://localhost:3000", "content-type": "application/json" },
    body: JSON.stringify({ prompt: "hello" }),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /text\/event-stream/);
  assert.equal(response.headers.get("access-control-allow-origin"), "http://localhost:3000");
  const text = await response.text();
  assert.match(text, /event: response\.created/);
  assert.match(text, /event: response\.completed/);
  await app.close();
});

test("CORS preflight allows DELETE so browsers can cancel jobs", async () => {
  const app = buildApp();
  const response = await app.inject({
    method: "OPTIONS",
    url: "/api/v1/ai/jobs/job_1",
    headers: { origin: "http://localhost:3000", "access-control-request-method": "DELETE" },
  });
  assert.match(String(response.headers["access-control-allow-methods"]), /DELETE/);
  await app.close();
});
