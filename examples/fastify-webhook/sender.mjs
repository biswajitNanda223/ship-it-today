import { randomUUID } from "node:crypto";
import { sign } from "./server.mjs";

/**
 * Deliver one event to another system.
 * - signs "timestamp.rawBody" with the shared secret
 * - keeps the SAME event id on every retry so the receiver can deduplicate
 * - retries network errors, 5xx and 429 with exponential backoff + jitter
 * - stops on other 4xx (the receiver rejected it; retrying will not help)
 */
export async function sendWebhook(url, type, data, { secret, retries = 5, baseMs = 500, timeoutMs = 5000, id = randomUUID() } = {}) {
  const body = JSON.stringify({ id, type, created: Date.now(), data });
  for (let attempt = 0; attempt <= retries; attempt++) {
    const ts = String(Math.floor(Date.now() / 1000)); // fresh timestamp per attempt
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", "x-timestamp": ts, "x-signature": sign(ts, body, secret) },
        body,
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.ok) return { delivered: true, id, attempts: attempt + 1, status: res.status };
      if (res.status < 500 && res.status !== 429) return { delivered: false, id, attempts: attempt + 1, status: res.status };
    } catch {
      /* network error or timeout: fall through to retry */
    }
    if (attempt < retries) await new Promise((r) => setTimeout(r, baseMs * 2 ** attempt * (0.5 + Math.random())));
  }
  return { delivered: false, id, attempts: retries + 1 }; // park in a dead-letter queue in production
}
