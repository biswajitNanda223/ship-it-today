import assert from "node:assert/strict";
import { build, processed } from "./server.mjs";
import { sendWebhook } from "./sender.mjs";
const app = build(); await app.listen({ port: 0 });
const url = `http://127.0.0.1:${app.server.address().port}/webhooks/payments`;
const secret = "dev-secret";
const r = await sendWebhook(url, "order.created", { orderId: 42, total: 1999 }, { secret });
assert.equal(r.delivered, true);
const again = await sendWebhook(url, "order.created", { orderId: 42 }, { secret, id: r.id }); // retry with same id
assert.equal(again.status, 200); // duplicate acknowledged
await new Promise((x) => setTimeout(x, 20));
assert.deepEqual(processed.filter((i) => i === r.id), [r.id], "handled exactly once");
const bad = await sendWebhook(url, "x", {}, { secret: "wrong", retries: 3, baseMs: 1 });
assert.equal(bad.delivered, false); assert.equal(bad.attempts, 1, "401 is not retried");
console.log("e2e ok", r); await app.close();
