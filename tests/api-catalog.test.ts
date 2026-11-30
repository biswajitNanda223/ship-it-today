import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import nextConfig from "../next.config";
import { endpoints, services } from "../app/api-lab/catalog";

const root = join(import.meta.dirname, "..");
const read = (p: string) => readFileSync(join(root, p), "utf8");
const walk = (dir: string): string[] =>
  readdirSync(join(root, dir)).flatMap((n) => {
    const rel = join(dir, n);
    return statSync(join(root, rel)).isDirectory() ? walk(rel) : [rel];
  });

/** Every route the services really declare, as "service METHOD path". */
function sourceRoutes(): Set<string> {
  const found = new Set<string>();

  // Fastify: app.<method>( … "/path" …) with the path possibly on a later line; routes sit under /api/v1 except /health
  for (const file of walk("apps/api/src/modules").filter((f) => f.endsWith(".routes.ts"))) {
    const src = read(file);
    for (const m of src.matchAll(/app\.(get|post|put|patch|delete)\b[\s\S]{0,200}?"(\/[^"]*)"([^;]{0,60})/g)) {
      const ws = /websocket:\s*true/.test(m[3]);
      found.add(`fastify ${ws ? "WS" : m[1].toUpperCase()} /api/v1${m[2]}`);
    }
  }
  found.add("fastify GET /health");

  // FastAPI
  for (const m of read("apps/fastapi/main.py").matchAll(/@app\.(get|post|put|patch|delete|websocket)\(\s*"([^"]+)"/g)) {
    found.add(`fastapi ${m[1] === "websocket" ? "WS" : m[1].toUpperCase()} ${m[2]}`);
  }

  // Rust (axum)
  for (const m of read("apps/rustgis/src/main.rs").matchAll(/\.route\("([^"]+)",\s*(get|post|put|patch|delete)\(/g)) {
    found.add(`rust ${m[2].toUpperCase()} ${m[1]}`);
  }

  // Next route handlers
  for (const file of walk("app/api").filter((f) => f.endsWith("route.ts"))) {
    const path = "/" + file.replace(/\/route\.ts$/, "").replace(/^app\//, "");
    for (const m of read(file).matchAll(/export (?:async )?function (GET|POST|PUT|PATCH|DELETE)\b/g)) found.add(`site ${m[1]} ${path}`);
  }
  return found;
}

test("the API reference lists exactly the endpoints the code declares", () => {
  const documented = new Set(endpoints.map((e) => `${e.service} ${e.method} ${e.path}`));
  const real = sourceRoutes();
  const undocumented = [...real].filter((r) => !documented.has(r));
  const phantom = [...documented].filter((d) => !real.has(d));
  assert.deepEqual(undocumented, [], "routes in the code that the reference does not document");
  assert.deepEqual(phantom, [], "documented endpoints that do not exist in the code");
  assert.equal(documented.size, endpoints.length, "no duplicate catalog entries");
});

test("every service has its own default port, matching the code", () => {
  const ports = services.filter((s) => s.base).map((s) => Number(new URL(s.base).port));
  assert.equal(new Set(ports).size, ports.length, "ports are unique so every service can run together");
  assert.match(read("apps/api/src/server.ts"), /PORT \?\? 4000/);
  assert.match(read("apps/rustgis/src/main.rs"), /0\.0\.0\.0:4100/);
  assert.match(read("apps/fastapi/README.md"), /--port 4200/);
});

test("the API tracks moved to /api-lab and the old URLs still redirect", async () => {
  for (const dir of ["rest", "public-apis", "genai", "rustgis", "trading", "reference", "try"]) {
    assert.ok(existsSync(join(root, `app/api-lab/${dir}/page.tsx`)), `/api-lab/${dir} exists`);
  }
  for (const gone of ["apis", "public-apis", "genai", "rustgis"]) {
    assert.ok(!existsSync(join(root, `app/learn/${gone}`)), `/learn/${gone} no longer exists as a page`);
  }
  const redirects = (await nextConfig.redirects?.()) ?? [];
  const to = (from: string) => redirects.find((r) => r.source === from)?.destination;
  assert.equal(to("/learn/apis"), "/api-lab/rest");
  assert.equal(to("/learn/apis/:path*"), "/api-lab/rest/:path*");
  assert.equal(to("/learn/public-apis/:path*"), "/api-lab/public-apis/:path*");
  assert.equal(to("/learn/genai"), "/api-lab/genai");
  assert.equal(to("/learn/rustgis"), "/api-lab/rustgis");
});

test("the academy and the API lab do not link into each other's old URLs", () => {
  const stale = walk("app")
    .filter((f) => /\.(ts|tsx)$/.test(f))
    .filter((f) => /\/learn\/(apis|public-apis|genai|rustgis)/.test(read(f)));
  assert.deepEqual(stale, [], "files still linking to moved /learn/* API URLs");
});
