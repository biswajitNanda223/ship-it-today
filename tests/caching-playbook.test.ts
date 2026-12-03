import assert from "node:assert/strict";
import test from "node:test";
import { UserRepository } from "../app/_lab/playbooks/caching/snippets/cache-aside";
import { EventBus, InvalidatingCache } from "../app/_lab/playbooks/caching/snippets/event-invalidation";
import { LfuCache } from "../app/_lab/playbooks/caching/snippets/lfu";
import { LruCache } from "../app/_lab/playbooks/caching/snippets/lru";
import { TwoLevelCache } from "../app/_lab/playbooks/caching/snippets/multi-level";
import { readThrough } from "../app/_lab/playbooks/caching/snippets/read-through";
import { RefreshAheadCache } from "../app/_lab/playbooks/caching/snippets/refresh-ahead";
import { CoalescingLoader } from "../app/_lab/playbooks/caching/snippets/request-coalescing";
import { ada, FakeClock, MemoryCache, MemoryDb } from "../app/_lab/playbooks/caching/snippets/testing";
import { TtlCache } from "../app/_lab/playbooks/caching/snippets/ttl";
import { WriteAroundStore } from "../app/_lab/playbooks/caching/snippets/write-around";
import { WriteBackCache } from "../app/_lab/playbooks/caching/snippets/write-back";
import { WriteThroughStore } from "../app/_lab/playbooks/caching/snippets/write-through";
import type { User } from "../app/_lab/playbooks/caching/snippets/types";

const setup = () => {
  const clock = new FakeClock();
  return { clock, cache: new MemoryCache<User>(clock.now), db: new MemoryDb([ada]) };
};

test("1 cache-aside: a miss loads and fills; the next read is a hit; update drops the stale copy", async () => {
  const { cache, db } = setup();
  const repo = new UserRepository(cache, db);
  assert.deepEqual(await repo.get("1"), ada);
  assert.deepEqual(await repo.get("1"), ada);
  assert.equal(db.reads, 1, "second read came from the cache");
  await repo.update({ id: "1", name: "Ada L." });
  assert.equal(cache.get("user:1"), undefined, "stale copy removed");
  assert.equal((await repo.get("1"))?.name, "Ada L.");
  assert.equal(db.reads, 2);
});

test("2 read-through: callers only talk to the cache, which loads for them", async () => {
  const db = new MemoryDb([ada]);
  const users = readThrough(db);
  await users.get("1");
  await users.get("1");
  assert.equal(db.reads, 1);
  assert.equal(await users.get("nope"), undefined);
});

test("3 refresh-ahead: serves instantly near expiry and reloads in the background", async () => {
  const clock = new FakeClock();
  let version = 1;
  let loads = 0;
  const cache = new RefreshAheadCache(async () => ({ id: "1", name: `v${version}` }), 1000, 0.8, clock.now);
  assert.equal((await cache.get("1"))?.name, "v1");
  loads = 0;
  version = 2;
  clock.advance(850); // past 80% but before expiry
  const served = await cache.get("1");
  assert.equal(served?.name, "v1", "still serves the cached value immediately");
  await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal((await cache.get("1"))?.name, "v2", "background refresh landed");
  assert.equal(loads, 0);
  clock.advance(5000); // expired and cold: must wait for a load
  assert.equal((await cache.get("1"))?.name, "v2");
});

test("3b refresh-ahead: a failing background reload keeps serving the old value", async () => {
  const clock = new FakeClock();
  let fail = false;
  const cache = new RefreshAheadCache(async () => {
    if (fail) throw new Error("db down");
    return ada;
  }, 1000, 0.5, clock.now);
  await cache.get("1");
  fail = true;
  clock.advance(600);
  assert.deepEqual(await cache.get("1"), ada);
});

test("4 write-through: the database is written first, then the cache; reads are warm", async () => {
  const { cache, db } = setup();
  const store = new WriteThroughStore(cache, db);
  await store.save({ id: "2", name: "Grace" });
  assert.equal(db.rows.get("2")?.name, "Grace");
  assert.equal((await store.get("2"))?.name, "Grace");
  assert.equal(db.reads, 0, "read was served from the cache");
  db.failNextSave = true;
  await assert.rejects(store.save({ id: "3", name: "Linus" }));
  assert.equal(cache.get("user:3"), undefined, "a failed save never reaches the cache");
});

test("5 write-back: writes are batched into one flush, failures are retried", async () => {
  const { cache, db } = setup();
  const wb = new WriteBackCache(cache, db, 60_000);
  wb.set({ id: "1", name: "A" });
  wb.set({ id: "1", name: "B" });
  wb.set({ id: "2", name: "C" });
  assert.equal(db.writes, 0, "nothing hit the database yet");
  await wb.flush();
  assert.equal(db.writes, 2, "two keys, each written once");
  assert.equal(db.rows.get("1")?.name, "B", "only the latest value");
  db.failNextSave = true;
  wb.set({ id: "9", name: "retry" });
  await wb.flush();
  assert.equal(db.rows.has("9"), false);
  await wb.close();
  assert.equal(db.rows.get("9")?.name, "retry", "close() flushes what failed before");
});

test("6 write-around: writes skip the cache; only reads fill it", async () => {
  const { cache, db } = setup();
  const store = new WriteAroundStore(cache, db);
  await store.save({ id: "5", name: "Edsger" });
  assert.equal(cache.get("user:5"), undefined, "a write does not populate the cache");
  assert.equal((await store.get("5"))?.name, "Edsger");
  assert.equal(cache.get("user:5")?.name, "Edsger", "the read did");
});

test("7 LRU: evicts the least recently used key; reads refresh recency", () => {
  const lru = new LruCache<number>(3);
  lru.set("a", 1);
  lru.set("b", 2);
  lru.set("c", 3);
  lru.get("a"); // a is now the most recent
  lru.set("d", 4); // evicts b
  assert.deepEqual(lru.snapshot(), ["c", "a", "d"]);
  assert.equal(lru.get("b"), undefined);
});

test("8 LFU: evicts the least frequently used key, oldest wins a tie", () => {
  const lfu = new LfuCache<number>(3);
  lfu.set("a", 1);
  lfu.set("b", 2);
  lfu.set("c", 3);
  lfu.get("a");
  lfu.get("a");
  lfu.get("c");
  lfu.set("d", 4); // b has the fewest hits (1)
  assert.deepEqual(
    lfu.snapshot().map((e) => e.key).sort(),
    ["a", "c", "d"],
  );
  const tie = new LfuCache<number>(2);
  tie.set("x", 1);
  tie.set("y", 2);
  tie.set("z", 3); // x and y both have 1 hit: the older x goes
  assert.deepEqual(tie.snapshot().map((e) => e.key), ["y", "z"]);
});

test("9 TTL: entries expire lazily on read and are removed in bulk by sweep()", () => {
  const clock = new FakeClock();
  const ttl = new TtlCache<string>(clock.now);
  ttl.set("a", "A", 1000);
  ttl.set("b", "B", 5000);
  ttl.set("c", "C", 1000);
  clock.advance(1500);
  assert.equal(ttl.get("a"), undefined, "expired on read");
  assert.equal(ttl.get("b"), "B");
  assert.equal(ttl.sweep(), 1, "c was never read, sweep removes it");
  assert.deepEqual(ttl.snapshot().map((e) => e.key), ["b"]);
});

test("10 event invalidation: purges on change and refuses a late, older value", () => {
  const bus = new EventBus();
  const cache = new InvalidatingCache(bus);
  cache.set("user:1", { id: "1", name: "v1" }, 1);
  bus.emit({ key: "user:1", version: 2 });
  assert.equal(cache.get("user:1"), undefined, "purged by the event");
  cache.set("user:1", { id: "1", name: "v1-late" }, 1); // a slow read finishing after the event
  assert.equal(cache.get("user:1"), undefined, "stale value rejected");
  cache.set("user:1", { id: "1", name: "v2" }, 2);
  assert.equal(cache.get("user:1")?.name, "v2");
});

test("11 request coalescing: 50 concurrent misses cause exactly one load", async () => {
  let calls = 0;
  const loader = new CoalescingLoader(async (key: string) => {
    calls++;
    await new Promise((r) => setTimeout(r, 10));
    return `value:${key}`;
  });
  const results = await Promise.all(Array.from({ length: 50 }, () => loader.get("hot")));
  assert.equal(calls, 1);
  assert.ok(results.every((r) => r === "value:hot"));
  await loader.get("hot");
  assert.equal(calls, 2, "after it finished, a new miss loads again");
});

test("12 multi-level: L1 → L2 → DB, promotion on an L2 hit, update clears both", async () => {
  const clock = new FakeClock();
  const l1 = new MemoryCache<User>(clock.now);
  const l2 = new MemoryCache<User>(clock.now);
  const db = new MemoryDb([ada]);
  const cache = new TwoLevelCache(l1, l2, db);
  await cache.get("1"); // DB → fills both
  assert.ok(l1.get("user:1") && l2.get("user:1"));
  clock.advance(6_000); // L1 expired (5 s), L2 still valid (5 min)
  assert.equal(l1.get("user:1"), undefined);
  await cache.get("1");
  assert.equal(db.reads, 1, "served by L2, not the database");
  assert.ok(l1.get("user:1"), "promoted back into L1");
  await cache.update({ id: "1", name: "Ada 2" });
  assert.equal(l1.get("user:1") ?? l2.get("user:1"), undefined);
});
