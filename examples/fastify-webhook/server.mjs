import Fastify from "fastify";
import { createHmac, timingSafeEqual } from "node:crypto";

const SECRET = process.env.WEBHOOK_SECRET ?? "dev-secret";
const TOLERANCE_S = 300; // reject requests older than 5 minutes (replay protection)

// Idempotency store. Use Redis or a DB unique key in production, not memory.
const seen = new Set();
// Work queue. Use BullMQ, SQS, Service Bus etc. in production.
const queue = [];

export function sign(timestamp, rawBody, secret = SECRET) {
  return createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
}

function safeEqual(a, b) {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y); // constant-time compare
}

export function build() {
  const app = Fastify({ logger: { level: "warn" }, bodyLimit: 1_048_576 }) // warn+ only: no "server listening" or per-request lines;

  // Keep the exact bytes: the signature is computed over the raw body, and
  // re-serialising parsed JSON would change it.
  app.addContentTypeParser("application/json", { parseAs: "buffer" }, (req, body, done) => done(null, body));

  app.post("/webhooks/payments", async (req, reply) => {
    const raw = req.body; // Buffer
    const sig = req.headers["x-signature"];
    const ts = req.headers["x-timestamp"];
    if (typeof sig !== "string" || typeof ts !== "string") return reply.code(400).send({ error: "missing headers" });

    // 1. Replay protection
    if (Math.abs(Date.now() / 1000 - Number(ts)) > TOLERANCE_S) return reply.code(400).send({ error: "stale timestamp" });

    // 2. Authenticity: HMAC over "timestamp.rawBody"
    if (!safeEqual(sig, sign(ts, raw.toString("utf8")))) return reply.code(401).send({ error: "bad signature" });

    // 3. Only now parse
    let event;
    try { event = JSON.parse(raw.toString("utf8")); } catch { return reply.code(400).send({ error: "invalid json" }); }
    if (!event?.id || !event?.type) return reply.code(400).send({ error: "invalid event" });

    // 4. Idempotency: providers retry, so the same event can arrive many times
    if (seen.has(event.id)) return reply.code(200).send({ received: true, duplicate: true });
    seen.add(event.id);

    // 5. Acknowledge fast, process later
    queue.push(event);
    setImmediate(drain);
    return reply.code(202).send({ received: true });
  });

  app.get("/healthz", async () => ({ ok: true }));
  return app;
}

export const processed = [];
async function drain() {
  while (queue.length) {
    const event = queue.shift();
    try {
      // your business logic: switch on event.type
      processed.push(event.id);
    } catch (err) {
      seen.delete(event.id); // let the provider's retry run it again
      console.error("failed", event.id, err);
    }
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  await build().listen({ port: Number(process.env.PORT ?? 3000), host: "0.0.0.0" });
}
