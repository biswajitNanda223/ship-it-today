import type { Badge, Flow, SceneEdge, SceneNode, NodeKind } from "../../types";
import type { Item, Panel, PStep, Strategy } from "./types";

/* ---- tiny authoring helpers ---- */
const n = (id: string, kind: NodeKind, label: string, x: number, y: number, sub?: string): SceneNode => ({ id, kind, label, x, y, sub });
const f = (from: string, to: string, tone: Flow["tone"], label?: string): Flow => ({ from, to, tone, label });
const b = (node: string, text: string, tone?: Badge["tone"]): Badge => ({ node, text, tone });
const it = (k: string, v: string, tag?: Item["tag"]): Item => ({ k, v, tag });
const P = (label: string, ...items: Item[]): Panel => ({ label, items });
const step = (title: string, text: string, o: Partial<Omit<PStep, "title" | "text">> = {}): PStep => ({ title, text, active: [], flows: [], panels: [], ...o });
const e = (from: string, to: string, dashed?: boolean): SceneEdge => ({ from, to, dashed });

/* ---- the two layouts most strategies share ---- */
const triangle: SceneNode[] = [n("app", "client", "Application", 140, 340), n("cache", "cache", "Cache", 500, 130), n("db", "db", "Database", 860, 340)];
const triangleEdges = [e("app", "cache"), e("cache", "db", true), e("app", "db")];
const line: SceneNode[] = [n("app", "client", "Application", 140, 290), n("cache", "cache", "Cache", 500, 290), n("db", "db", "Database", 860, 290)];
const lineEdges = [e("app", "cache"), e("cache", "db")];

const ada = "Ada";

export const strategies: Strategy[] = [
  /* 1 ─────────────────────────────────────────────── */
  {
    id: "cache-aside",
    n: 1,
    name: "Cache-Aside",
    family: "Read",
    bestFor: "Read-heavy workloads",
    summary: "The application owns the logic: look in the cache, and if the data isn't there, load it from the database and put it in the cache yourself.",
    how: ["Ask the cache for the key.", "On a hit, return it. The database is never touched.", "On a miss, read the database, store the result in the cache with a TTL, then return it.", "On a write, update the database first and delete the cached copy; the next read refills it."],
    pros: ["Simple and the most widely used", "Only data that is actually requested is cached", "If the cache goes down, the system still works (just slower)"],
    cons: ["The first request for every key is slow (a cold miss)", "Every caller must remember the pattern, or you get inconsistent behaviour", "Stale data is possible until the TTL or an invalidation"],
    use: ["Read-heavy services with data that tolerates a little staleness", "You want the cache to be optional and easy to remove"],
    avoid: ["Hot keys that must never miss (see Refresh-Ahead)", "You need to read your own writes immediately without extra care"],
    pitfall: "On update, delete the key instead of writing the new value into the cache: two concurrent writers can otherwise leave the older value behind.",
    file: "cache-aside",
    nodes: triangle,
    edges: triangleEdges,
    scenarios: [
      {
        name: "Cache miss",
        steps: [
          step("1 · Ask the cache", "The application receives a request for user 1 and asks the cache first.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "get user:1")], panels: [P("Cache"), P("Database", it("user:1", ada))] }),
          step("2 · Miss", "Nothing is stored under that key, so the cache answers with a miss.", { active: ["app", "cache"], flows: [f("cache", "app", "miss", "miss")], badges: [b("cache", "empty", "miss")], panels: [P("Cache"), P("Database", it("user:1", ada))] }),
          step("3 · The app reads the database", "The application, not the cache, goes to the source of truth.", { active: ["app", "db"], flows: [f("app", "db", "req", "SELECT user 1"), f("db", "app", "res", "Ada")], panels: [P("Cache"), P("Database", it("user:1", ada))] }),
          step("4 · The app fills the cache", "It stores the row with a TTL so the next request is a hit.", { active: ["app", "cache"], flows: [f("app", "cache", "data", "set user:1 · ttl 60s")], badges: [b("cache", "filled", "hit")], panels: [P("Cache", it("user:1", ada, "new")), P("Database", it("user:1", ada))] }),
        ],
      },
      {
        name: "Cache hit",
        steps: [
          step("1 · Ask the cache", "The same request arrives again.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "get user:1")], panels: [P("Cache", it("user:1", ada)), P("Database", it("user:1", ada))] }),
          step("2 · Hit", "The value is there. The database never hears about this request.", { active: ["app", "cache"], dim: ["db"], flows: [f("cache", "app", "hit", "Ada · 1 ms")], badges: [b("cache", "HIT", "hit")], panels: [P("Cache", it("user:1", ada, "hot")), P("Database", it("user:1", ada))] }),
        ],
      },
      {
        name: "Update",
        steps: [
          step("1 · Write to the database", "The source of truth is updated first, so a failure here leaves the cache correct.", { active: ["app", "db"], flows: [f("app", "db", "req", "UPDATE name = 'Ada L.'")], panels: [P("Cache", it("user:1", ada, "stale")), P("Database", it("user:1", "Ada L.", "new"))] }),
          step("2 · Delete the cached copy", "The stale entry is removed rather than overwritten.", { active: ["app", "cache"], flows: [f("app", "cache", "err", "delete user:1")], panels: [P("Cache", it("user:1", ada, "gone")), P("Database", it("user:1", "Ada L."))] }),
          step("3 · The next read refills it", "Whoever asks next takes a miss and loads the fresh value.", { active: ["app", "cache", "db"], flows: [f("app", "cache", "miss", "miss"), f("app", "db", "req", "load"), f("app", "cache", "data", "set")], panels: [P("Cache", it("user:1", "Ada L.", "new")), P("Database", it("user:1", "Ada L."))] }),
        ],
      },
    ],
  },

  /* 2 ─────────────────────────────────────────────── */
  {
    id: "read-through",
    n: 2,
    name: "Read-Through",
    family: "Read",
    bestFor: "Simple reads, loading handled by the cache",
    summary: "The application only talks to the cache. When the cache has a miss, the cache itself fetches the data from the database.",
    how: ["The application always calls cache.get(key).", "On a miss, the cache runs its configured loader against the database.", "The cache stores the result and returns it.", "Loading logic lives in one place instead of in every caller."],
    pros: ["Call sites stay trivial: one call, no branching", "The loading and caching logic is centralised and consistent", "Easy to add metrics, retries and coalescing in one spot"],
    cons: ["The cache layer must know how to reach the database", "Harder to use with a plain key-value store that cannot run a loader", "Still has a cold first miss"],
    use: ["You want one consistent read path for the whole codebase", "You are building a data-access layer or a library"],
    avoid: ["You need different load logic per call site", "Your cache is a remote service that can't run your code"],
    pitfall: "Put request coalescing in the loader, otherwise a popular miss lets many callers trigger the same load at once.",
    file: "read-through",
    nodes: line,
    edges: lineEdges,
    scenarios: [
      {
        name: "First read",
        steps: [
          step("1 · The app only knows the cache", "There is no database call in the application code at all.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "get user:1")], panels: [P("Cache"), P("Database", it("user:1", ada))] }),
          step("2 · The cache loads for the caller", "On a miss the cache runs its loader against the database.", { active: ["cache", "db"], flows: [f("cache", "db", "req", "loader(user:1)"), f("db", "cache", "res", "Ada")], badges: [b("cache", "miss → load", "miss")], panels: [P("Cache"), P("Database", it("user:1", ada))] }),
          step("3 · Stored and returned", "The value is stored and handed back. The caller never knew there was a miss.", { active: ["app", "cache"], flows: [f("cache", "app", "res", "Ada")], panels: [P("Cache", it("user:1", ada, "new")), P("Database", it("user:1", ada))] }),
        ],
      },
      {
        name: "Next read",
        steps: [
          step("1 · Same call", "The application makes exactly the same call.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "get user:1")], panels: [P("Cache", it("user:1", ada)), P("Database", it("user:1", ada))] }),
          step("2 · Served from memory", "The database is not involved.", { active: ["app", "cache"], dim: ["db"], flows: [f("cache", "app", "hit", "Ada")], badges: [b("cache", "HIT", "hit")], panels: [P("Cache", it("user:1", ada, "hot")), P("Database", it("user:1", ada))] }),
        ],
      },
    ],
  },

  /* 3 ─────────────────────────────────────────────── */
  {
    id: "refresh-ahead",
    n: 3,
    name: "Refresh-Ahead",
    family: "Read",
    bestFor: "Hot keys that must not miss",
    summary: "Reload popular entries in the background before they expire, so readers never wait for a rebuild.",
    how: ["Each entry stores when it expires and when it should be refreshed (for example at 80% of its TTL).", "A read before the refresh point is a normal hit.", "A read after it still returns the current value immediately and kicks off a background reload.", "The reload replaces the entry, so it never actually expires."],
    pros: ["Hot keys never take a cold miss", "Latency stays flat even right at expiry time", "A failing reload can keep serving the old value"],
    cons: ["Spends database work on keys that may not be read again", "More moving parts: timers, background jobs and de-duplication", "Needs a good guess of which keys deserve it"],
    use: ["A small set of very popular keys (home page data, config, rankings)", "Rebuilding the value is slow or expensive"],
    avoid: ["A huge long tail of rarely-read keys", "Data that must be perfectly fresh"],
    pitfall: "Make sure only one refresh per key runs at a time, and catch its errors so a failing reload doesn't turn into an unhandled rejection.",
    file: "refresh-ahead",
    nodes: line,
    edges: lineEdges,
    scenarios: [
      {
        name: "Refreshing ahead",
        steps: [
          step("1 · A young entry", "At 10 s of a 60 s TTL the entry is plainly fresh.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "get home"), f("cache", "app", "hit", "v1")], badges: [b("cache", "age 10s / 60s", "hit")], panels: [P("Cache", it("home", "v1")), P("Database", it("home", "v2"))] }),
          step("2 · An ageing entry", "At 50 s (past 80%) the reader still gets v1 instantly…", { active: ["app", "cache"], flows: [f("app", "cache", "req", "get home"), f("cache", "app", "hit", "v1 · instant")], badges: [b("cache", "age 50s · refresh due", "miss")], panels: [P("Cache", it("home", "v1", "stale")), P("Database", it("home", "v2"))] }),
          step("3 · …and a reload starts in the background", "Nobody waits for it. The reader has already been served.", { active: ["cache", "db"], flows: [f("cache", "db", "req", "reload home (background)"), f("db", "cache", "res", "v2")], panels: [P("Cache", it("home", "v1", "stale")), P("Database", it("home", "v2"))] }),
          step("4 · The entry was replaced before it expired", "The next reader gets v2 with no miss, and the TTL restarts.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "get home"), f("cache", "app", "hit", "v2")], badges: [b("cache", "age 0s", "hit")], panels: [P("Cache", it("home", "v2", "new")), P("Database", it("home", "v2"))] }),
        ],
      },
      {
        name: "Without it (contrast)",
        steps: [
          step("1 · The entry expires", "With plain TTL caching, at 60 s the entry simply disappears.", { active: ["cache"], badges: [b("cache", "expired", "err")], panels: [P("Cache", it("home", "v1", "gone")), P("Database", it("home", "v2"))] }),
          step("2 · One unlucky reader pays", "That reader takes a miss and waits for the full rebuild, while everyone behind them may too.", { active: ["app", "cache", "db"], flows: [f("app", "cache", "miss", "get home → miss"), f("cache", "db", "req", "slow rebuild"), f("db", "app", "res", "v2 · 800 ms")], panels: [P("Cache"), P("Database", it("home", "v2"))] }),
        ],
      },
    ],
  },

  /* 4 ─────────────────────────────────────────────── */
  {
    id: "write-through",
    n: 4,
    name: "Write-Through",
    family: "Write",
    bestFor: "Consistent data, slower writes",
    summary: "Every write goes through the cache and is written to the database before the call returns, so the cache is always current.",
    how: ["The application writes to the cache layer.", "The write is applied to the database synchronously.", "Only when the database confirms is the cache updated and the call acknowledged.", "Reads afterwards are always warm and correct."],
    pros: ["Cache and database stay in step", "Reads right after writes are hits", "Simple mental model: no dirty data in the cache"],
    cons: ["Every write pays the database latency", "Caches data that may never be read again", "A slow database slows every writer"],
    use: ["Read-after-write must be correct (profiles, settings, balances shown to the user)", "Reads far outnumber writes"],
    avoid: ["Very write-heavy workloads", "Write-once data that is rarely read"],
    pitfall: "Write the database first, then the cache. If you update the cache first and the database write fails, the cache now holds data that was never saved.",
    file: "write-through",
    nodes: line,
    edges: lineEdges,
    scenarios: [
      {
        name: "A write",
        steps: [
          step("1 · The app saves through the cache", "One call from the application's point of view.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "save user 1 = Ada L.")], panels: [P("Cache", it("user:1", ada)), P("Database", it("user:1", ada))] }),
          step("2 · Database first", "The change is made durable before anything else.", { active: ["cache", "db"], flows: [f("cache", "db", "data", "UPDATE (synchronous)"), f("db", "cache", "res", "committed")], panels: [P("Cache", it("user:1", ada, "stale")), P("Database", it("user:1", "Ada L.", "new"))] }),
          step("3 · Then the cache, then the ack", "Cache and database now agree, and only now does the caller get its answer.", { active: ["app", "cache"], flows: [f("cache", "app", "res", "saved")], panels: [P("Cache", it("user:1", "Ada L.", "new")), P("Database", it("user:1", "Ada L."))] }),
        ],
      },
      {
        name: "A read afterwards",
        steps: [
          step("1 · Read after write", "The very next read sees the new value.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "get user:1"), f("cache", "app", "hit", "Ada L.")], badges: [b("cache", "HIT", "hit")], panels: [P("Cache", it("user:1", "Ada L.", "hot")), P("Database", it("user:1", "Ada L."))] }),
        ],
      },
    ],
  },

  /* 5 ─────────────────────────────────────────────── */
  {
    id: "write-back",
    n: 5,
    name: "Write-Back",
    family: "Write",
    bestFor: "Fast writes, with a crash risk",
    summary: "Writes land in the cache and return immediately. A background process saves the changes to the database later, in batches.",
    how: ["The application writes to the cache, which marks the entry dirty and acknowledges at once.", "Dirty entries are collected, so ten updates to one key become one write.", "A timer or a size limit triggers a flush that writes the batch to the database.", "On shutdown, flush everything first."],
    pros: ["Writes are as fast as memory", "Batching and coalescing slash database load", "Absorbs bursts without overloading the database"],
    cons: ["If the cache dies before a flush, those writes are lost", "The database is briefly behind the cache", "Hardest to get right: retries, ordering, shutdown"],
    use: ["High write rates where losing a few seconds of data is acceptable (counters, view counts, telemetry)", "You can make the cache itself durable or replicated"],
    avoid: ["Money, orders, or anything that must never be lost", "Other systems read the database directly and need fresh data"],
    pitfall: "Re-queue failed writes and never let a retry overwrite a newer value for the same key.",
    file: "write-back",
    nodes: line,
    edges: lineEdges,
    scenarios: [
      {
        name: "Write burst, then flush",
        steps: [
          step("1 · A write returns instantly", "Memory only. The caller is already done.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "set user 1 = Ada L."), f("cache", "app", "res", "ok · 0.1 ms")], badges: [b("cache", "dirty: 1", "miss")], panels: [P("Cache", it("user:1", "Ada L.", "dirty")), P("Database", it("user:1", ada))] }),
          step("2 · More writes pile up", "A second write to user 1 replaces the first in the dirty set; user 2 is added.", { active: ["app", "cache"], flows: [f("app", "cache", "req", "set user 1 = Ada M."), f("app", "cache", "req", "set user 2 = Grace")], badges: [b("cache", "dirty: 2", "miss")], panels: [P("Cache", it("user:1", "Ada M.", "dirty"), it("user:2", "Grace", "dirty")), P("Database", it("user:1", ada))] }),
          step("3 · The flush writes one batch", "Three writes became two database writes, and the database only saw the latest value.", { active: ["cache", "db"], flows: [f("cache", "db", "data", "batch · 2 rows")], badges: [b("cache", "flushed", "hit")], panels: [P("Cache", it("user:1", "Ada M."), it("user:2", "Grace")), P("Database", it("user:1", "Ada M.", "new"), it("user:2", "Grace", "new"))] }),
        ],
      },
      {
        name: "If the cache crashes first",
        steps: [
          step("1 · Dirty data lives only in memory", "Two acknowledged writes exist nowhere else.", { active: ["cache"], badges: [b("cache", "dirty: 2", "miss")], panels: [P("Cache", it("user:1", "Ada M.", "dirty"), it("user:2", "Grace", "dirty")), P("Database", it("user:1", ada))] }),
          step("2 · The process dies before the flush", "The unsaved changes are gone for good. Callers were told 'ok'.", { active: ["cache"], flows: [f("cache", "db", "err", "never sent")], badges: [b("cache", "CRASH", "err")], panels: [P("Cache", it("user:1", "Ada M.", "gone"), it("user:2", "Grace", "gone")), P("Database", it("user:1", ada))] }),
        ],
      },
    ],
  },

  /* 6 ─────────────────────────────────────────────── */
  {
    id: "write-around",
    n: 6,
    name: "Write-Around",
    family: "Write",
    bestFor: "Write-once data, no cache churn",
    summary: "Writes go straight to the database and skip the cache. Data only enters the cache when it is read.",
    how: ["On a write, update the database and drop any cached copy.", "The cache is not populated by the write.", "A later read misses, loads the value, and caches it (cache-aside).", "Data that is written once and rarely read never occupies cache memory."],
    pros: ["No cache churn from data nobody reads", "Keeps the cache full of what is actually hot", "Very simple write path"],
    cons: ["A read right after a write is always a miss", "Not helpful if freshly written data is read immediately", "Needs invalidation so old copies don't linger"],
    use: ["Logs, audit records, uploads, event streams: lots of writes, few reads", "Writes would otherwise evict useful entries"],
    avoid: ["Data that is read right after it is written (chat messages, new posts)"],
    pitfall: "Always delete the cached copy on write, or the old value will be served until its TTL.",
    file: "write-around",
    nodes: triangle,
    edges: triangleEdges,
    scenarios: [
      {
        name: "Write, then read",
        steps: [
          step("1 · The write skips the cache", "It goes directly to the database.", { active: ["app", "db"], dim: ["cache"], flows: [f("app", "db", "req", "INSERT / UPDATE")], panels: [P("Cache", it("user:1", ada, "stale")), P("Database", it("user:1", "Ada L.", "new"))] }),
          step("2 · Remove any old copy", "Otherwise readers would be served the previous value.", { active: ["app", "cache"], flows: [f("app", "cache", "err", "delete user:1")], panels: [P("Cache", it("user:1", ada, "gone")), P("Database", it("user:1", "Ada L."))] }),
          step("3 · The cache stays untouched by the write", "Nothing was added. Only a read will ever put data here.", { active: [], badges: [b("cache", "no new entries", "ctl")], panels: [P("Cache"), P("Database", it("user:1", "Ada L."))] }),
          step("4 · A read fills it", "The first read misses, loads from the database and caches the value.", { active: ["app", "cache", "db"], flows: [f("app", "cache", "miss", "miss"), f("app", "db", "req", "load"), f("app", "cache", "data", "set")], panels: [P("Cache", it("user:1", "Ada L.", "new")), P("Database", it("user:1", "Ada L."))] }),
        ],
      },
    ],
  },

  /* 7–9: eviction policies, shown by the live simulator ───────── */
  {
    id: "lru",
    n: 7,
    name: "LRU",
    family: "Eviction",
    bestFor: "Recency: drop the least recently used",
    summary: "When the cache is full, evict the entry that has gone the longest without being used. Recently touched keys are assumed to be needed again soon.",
    how: ["Keep entries ordered from least to most recently used.", "Every read or write moves the entry to the 'most recent' end.", "When capacity is exceeded, remove the one at the 'least recent' end.", "A Map (which remembers insertion order) makes this about ten lines."],
    pros: ["Excellent general-purpose default", "Adapts quickly when access patterns shift", "Cheap: O(1) per operation"],
    cons: ["One big scan can flush out genuinely hot data", "Ignores how often something is used, only when", "Needs bookkeeping on every read"],
    use: ["You don't know the access pattern and want a sensible default", "Working sets that move over time (sessions, recent documents)"],
    avoid: ["Large sequential scans through data you will never read again"],
    pitfall: "Reads must also update recency, which is a write to shared state. Mind locking in multi-threaded code.",
    file: "lru",
    policy: "lru",
    nodes: [],
    edges: [],
    scenarios: [],
  },
  {
    id: "lfu",
    n: 8,
    name: "LFU",
    family: "Eviction",
    bestFor: "Popularity: drop the fewest hits",
    summary: "When the cache is full, evict the entry that has been used the fewest times. Genuinely popular keys survive even if they were not touched this second.",
    how: ["Count how many times each key has been read.", "On eviction, remove the key with the lowest count (oldest wins ties).", "A newly inserted key starts at 1, so it is the first to go if nothing else changes.", "Production versions age the counters so old favourites don't live forever."],
    pros: ["Keeps stable favourites resident", "Resists scans: a key read once will not displace a popular one", "Good when popularity is steady (product pages, popular videos)"],
    cons: ["Slow to adapt: yesterday's hit can hog space", "New entries are vulnerable until they build up a count", "Slightly more bookkeeping than LRU"],
    use: ["A long-lived, stable set of popular items", "Scans and one-off reads are common"],
    avoid: ["Trending data that changes quickly", "Without counter ageing, long-running caches with shifting popularity"],
    pitfall: "Add counter decay (halve counts periodically), or an old star will block new favourites forever.",
    file: "lfu",
    policy: "lfu",
    nodes: [],
    edges: [],
    scenarios: [],
  },
  {
    id: "ttl",
    n: 9,
    name: "TTL Expiry",
    family: "Eviction",
    bestFor: "Time caps staleness",
    summary: "Every entry carries a time-to-live. Once it has passed, the entry is treated as gone. It bounds how stale data can be, whatever else happens.",
    how: ["Store an expiry time with each entry.", "On read, check it; if it has passed, delete the entry and report a miss (lazy expiry).", "Periodically sweep the cache so unread keys don't linger forever.", "Pick TTLs by how much staleness the data can tolerate."],
    pros: ["A hard upper bound on staleness", "A safety net even when invalidation has bugs", "Trivial to reason about"],
    cons: ["Entries can be dropped while still valid, causing needless misses", "Many keys expiring together cause a stampede", "Choosing the right value is guesswork"],
    use: ["Almost every cache, alongside another policy", "Data with a natural freshness window (prices, feeds)"],
    avoid: ["Relying on TTL alone when data must be fresh the moment it changes"],
    pitfall: "Add random jitter to TTLs. If a million keys were cached at the same moment and share one TTL, they all expire at the same moment.",
    file: "ttl",
    policy: "ttl",
    nodes: [],
    edges: [],
    scenarios: [],
  },

  /* 10 ────────────────────────────────────────────── */
  {
    id: "event-invalidation",
    n: 10,
    name: "Event Invalidation",
    family: "Invalidation & scale",
    bestFor: "Always-fresh data, purge on change",
    summary: "Instead of waiting for a TTL, the system announces every change, and caches remove or refresh the affected entries as soon as they hear about it.",
    how: ["A change is committed to the database.", "An event (row.updated, with a version) is published, for example through the outbox pattern or change data capture.", "Every cache subscribed to those events deletes the matching key.", "Versions let a cache refuse a stale value that arrives late."],
    pros: ["Data is fresh within moments of a change", "Works across many cache nodes and services", "Lets you use long TTLs as a backstop"],
    cons: ["Needs an event pipeline that must itself be reliable", "More infrastructure to run and monitor", "Races: a slow read can re-insert an old value after the purge"],
    use: ["Content that must reflect edits quickly (product catalogues, permissions)", "Many services share the same cached data"],
    avoid: ["You have no reliable way to publish change events", "Staleness of a few minutes is perfectly fine"],
    pitfall: "Version your values and reject anything older than the newest event you have seen, otherwise a late read undoes the invalidation.",
    file: "event-invalidation",
    nodes: [n("writer", "server", "Writer service", 130, 130), n("db", "db", "Database", 480, 130), n("bus", "queue", "Event bus", 840, 130), n("cache", "cache", "Cache", 840, 420), n("reader", "user", "Reader", 130, 420)],
    edges: [e("writer", "db"), e("db", "bus"), e("bus", "cache"), e("reader", "cache"), e("cache", "db", true)],
    scenarios: [
      {
        name: "A write purges the cache",
        steps: [
          step("1 · A change is committed", "The cache still holds the old value, for now.", { active: ["writer", "db"], flows: [f("writer", "db", "req", "UPDATE user 1 (v2)")], panels: [P("Cache", it("user:1", "Ada v1", "stale")), P("Database", it("user:1", "Ada v2", "new"))] }),
          step("2 · An event is published", "The database change becomes a message with a version number.", { active: ["db", "bus"], flows: [f("db", "bus", "data", "row.updated · user:1 · v2")], panels: [P("Cache", it("user:1", "Ada v1", "stale")), P("Database", it("user:1", "Ada v2"))] }),
          step("3 · The cache hears it and purges", "No TTL needed: the stale entry is removed within moments.", { active: ["bus", "cache"], flows: [f("bus", "cache", "err", "purge user:1")], panels: [P("Cache", it("user:1", "Ada v1", "gone")), P("Database", it("user:1", "Ada v2"))] }),
          step("4 · The next read is fresh", "A miss loads v2 from the database.", { active: ["reader", "cache", "db"], flows: [f("reader", "cache", "miss", "get user:1 → miss"), f("cache", "db", "req", "load"), f("cache", "reader", "res", "Ada v2")], panels: [P("Cache", it("user:1", "Ada v2", "new")), P("Database", it("user:1", "Ada v2"))] }),
        ],
      },
      {
        name: "The late-read race",
        steps: [
          step("1 · A slow read begins", "A reader misses and starts loading from the database. It reads v1…", { active: ["reader", "cache", "db"], flows: [f("reader", "cache", "miss", "miss"), f("cache", "db", "req", "load (slow)")], panels: [P("Cache"), P("Database", it("user:1", "Ada v1"))] }),
          step("2 · Meanwhile the row changes", "…but before it finishes, v2 is committed and the purge event arrives.", { active: ["bus", "cache"], flows: [f("bus", "cache", "err", "purge · latest = v2")], badges: [b("cache", "latest seen: v2", "ctl")], panels: [P("Cache"), P("Database", it("user:1", "Ada v2", "new"))] }),
          step("3 · The slow read finishes with v1", "Without a check, it would now cache the old value and the purge would have achieved nothing.", { active: ["cache", "db"], flows: [f("db", "cache", "err", "set user:1 = v1 ?")], panels: [P("Cache"), P("Database", it("user:1", "Ada v2"))] }),
          step("4 · The version check rejects it", "v1 is older than the newest event (v2), so the cache refuses to store it.", { active: ["cache"], badges: [b("cache", "v1 < v2 · rejected", "hit")], panels: [P("Cache"), P("Database", it("user:1", "Ada v2"))] }),
        ],
      },
    ],
  },

  /* 11 ────────────────────────────────────────────── */
  {
    id: "request-coalescing",
    n: 11,
    name: "Request Coalescing",
    family: "Invalidation & scale",
    bestFor: "No stampede: one database call per key",
    summary: "When many requests miss on the same key at the same moment, only one goes to the database. The others wait for its result and share it.",
    how: ["Keep a map of loads that are currently in flight, by key.", "On a miss, check the map. If a load is running, return its promise.", "Otherwise start the load and store its promise in the map.", "When it settles, remove it. All waiters receive the same result."],
    pros: ["Turns a cache stampede into a single query", "Protects the database exactly when it is most vulnerable", "Tiny to implement with a Map of promises"],
    cons: ["Only de-duplicates inside one process; each server still makes its own call", "One slow or failing load makes everyone wait or fail together", "Needs timeouts so a stuck load doesn't block forever"],
    use: ["A hot key expires and thousands of requests arrive together", "Loads are expensive (big queries, remote APIs)"],
    avoid: ["Loads that must be unique per caller"],
    pitfall: "Remove the in-flight entry in `finally`, otherwise one failed load is cached forever as a rejected promise.",
    file: "request-coalescing",
    nodes: [n("a", "user", "Request A", 130, 130), n("b", "user", "Request B", 130, 290), n("c", "user", "Request C", 130, 450), n("gate", "lb", "Coalescer", 500, 290, "in-flight map"), n("db", "db", "Database", 860, 290)],
    edges: [e("a", "gate"), e("b", "gate"), e("c", "gate"), e("gate", "db")],
    scenarios: [
      {
        name: "Without coalescing",
        steps: [
          step("1 · A hot key expires", "Three requests arrive in the same instant and all miss.", { active: ["a", "b", "c"], flows: [f("a", "db", "miss", "miss"), f("b", "db", "miss", "miss"), f("c", "db", "miss", "miss")], panels: [P("Cache"), P("Database", it("home", "v2"))] }),
          step("2 · The database runs the same query three times", "Scale this to 3,000 requests and a cache miss becomes a database outage. This is a cache stampede.", { active: ["a", "b", "c", "db"], flows: [f("a", "db", "err", "SELECT home"), f("b", "db", "err", "SELECT home"), f("c", "db", "err", "SELECT home")], badges: [b("db", "3 identical queries", "err")], panels: [P("Database", it("queries", "3", "stale"))] }),
        ],
      },
      {
        name: "With coalescing",
        steps: [
          step("1 · Three requests miss together", "They all reach the coalescer first.", { active: ["a", "b", "c", "gate"], flows: [f("a", "gate", "miss", "get home"), f("b", "gate", "miss", "get home"), f("c", "gate", "miss", "get home")], panels: [P("In-flight", ), P("Database", it("home", "v2"))] }),
          step("2 · One of them leads", "The first request starts the load and records it. B and C find it in the map and simply wait.", { active: ["gate", "db"], flows: [f("gate", "db", "req", "ONE load: home")], badges: [b("gate", "in-flight: home", "ctl"), b("b", "waiting…", "miss"), b("c", "waiting…", "miss")], panels: [P("In-flight", it("home", "A is loading", "new")), P("Database", it("home", "v2"))] }),
          step("3 · The result is shared", "The single answer is handed to everyone who was waiting, and the entry is removed.", { active: ["gate", "a", "b", "c"], flows: [f("db", "gate", "res", "v2"), f("gate", "a", "res", "v2"), f("gate", "b", "res", "v2"), f("gate", "c", "res", "v2")], badges: [b("db", "1 query, not 3", "hit")], panels: [P("In-flight"), P("Database", it("queries", "1", "new"))] }),
        ],
      },
    ],
  },

  /* 12 ────────────────────────────────────────────── */
  {
    id: "multi-level",
    n: 12,
    name: "Multi-Level Cache",
    family: "Invalidation & scale",
    bestFor: "Low latency at every tier",
    summary: "Stack caches from fastest and smallest to slower and larger: an in-process L1, a shared L2, then the database. Each level catches what the one above missed.",
    how: ["Check L1 (in this process, nanoseconds).", "On a miss, check L2 (shared, such as Redis, about a millisecond) and promote the value into L1.", "On a miss there too, load from the database and fill both levels.", "On a write, invalidate every level."],
    pros: ["Most reads never leave the process", "L2 shields the database from every instance's misses", "Each level can be sized and tuned independently"],
    cons: ["L1 copies differ between instances and can be stale", "More invalidation paths, so more ways to be wrong", "More memory and more moving parts"],
    use: ["Very high read rates on a fleet of servers", "Hot reference data (feature flags, configuration, catalogues)"],
    avoid: ["Data that must be consistent across instances instantly"],
    pitfall: "Give L1 a very short TTL (seconds). Each instance has its own L1, so you cannot invalidate it from afar.",
    file: "multi-level",
    nodes: [n("app", "client", "Application", 110, 290), n("l1", "cache", "L1", 380, 290, "in-process"), n("l2", "cache", "L2", 640, 290, "shared · Redis"), n("db", "db", "Database", 890, 290)],
    edges: [e("app", "l1"), e("l1", "l2"), e("l2", "db")],
    scenarios: [
      {
        name: "L1 hit",
        steps: [
          step("1 · Answered inside the process", "No network is involved at all.", { active: ["app", "l1"], dim: ["l2", "db"], flows: [f("app", "l1", "req", "get user:1"), f("l1", "app", "hit", "Ada · 0.001 ms")], badges: [b("l1", "HIT", "hit")], panels: [P("L1", it("user:1", ada, "hot")), P("L2", it("user:1", ada)), P("Database", it("user:1", ada))] }),
        ],
      },
      {
        name: "L2 hit and promotion",
        steps: [
          step("1 · L1 misses", "Its entry expired a moment ago.", { active: ["app", "l1"], flows: [f("app", "l1", "req", "get user:1"), f("l1", "app", "miss", "miss")], badges: [b("l1", "miss", "miss")], panels: [P("L1"), P("L2", it("user:1", ada)), P("Database", it("user:1", ada))] }),
          step("2 · L2 has it", "One network round trip to the shared cache, still about a millisecond.", { active: ["l1", "l2"], dim: ["db"], flows: [f("l1", "l2", "req", "get user:1"), f("l2", "l1", "hit", "Ada · 1 ms")], badges: [b("l2", "HIT", "hit")], panels: [P("L1"), P("L2", it("user:1", ada, "hot")), P("Database", it("user:1", ada))] }),
          step("3 · Promoted into L1", "The next request on this instance will be answered locally.", { active: ["l1", "app"], flows: [f("l1", "app", "res", "Ada")], panels: [P("L1", it("user:1", ada, "new")), P("L2", it("user:1", ada)), P("Database", it("user:1", ada))] }),
        ],
      },
      {
        name: "Full miss",
        steps: [
          step("1 · Both levels miss", "Nothing anywhere has user 1.", { active: ["app", "l1", "l2"], flows: [f("app", "l1", "miss", "miss"), f("l1", "l2", "miss", "miss")], panels: [P("L1"), P("L2"), P("Database", it("user:1", ada))] }),
          step("2 · The database is read", "The only slow step in the whole chain.", { active: ["l2", "db"], flows: [f("l2", "db", "req", "load user:1"), f("db", "l2", "res", "Ada")], panels: [P("L1"), P("L2"), P("Database", it("user:1", ada))] }),
          step("3 · Both levels are filled", "L2 gets a long TTL (minutes); L1 gets a short one (seconds).", { active: ["l2", "l1", "app"], flows: [f("l2", "l1", "data", "fill"), f("l1", "app", "res", "Ada")], panels: [P("L1", it("user:1", ada, "new")), P("L2", it("user:1", ada, "new")), P("Database", it("user:1", ada))] }),
        ],
      },
    ],
  },
];

export const families = ["Read", "Write", "Eviction", "Invalidation & scale"] as const;

/** One row per strategy for the comparison table. */
export const comparison: { id: string; reads: string; writes: string; fresh: string; effort: string; risk: string }[] = [
  { id: "cache-aside", reads: "Fast after first miss", writes: "Normal (DB) + delete", fresh: "Until TTL / delete", effort: "Low", risk: "Stale reads" },
  { id: "read-through", reads: "Fast after first miss", writes: "Not defined", fresh: "Until TTL", effort: "Low–medium", risk: "Cache must reach the DB" },
  { id: "refresh-ahead", reads: "Always fast for hot keys", writes: "Not defined", fresh: "Within one refresh", effort: "Medium", risk: "Wasted reloads" },
  { id: "write-through", reads: "Always warm", writes: "Slower (waits for DB)", fresh: "Strong", effort: "Low", risk: "Slow writes" },
  { id: "write-back", reads: "Always warm", writes: "Fastest (memory)", fresh: "DB lags cache", effort: "High", risk: "Data loss on crash" },
  { id: "write-around", reads: "Miss after a write", writes: "Normal (DB)", fresh: "Until delete", effort: "Low", risk: "Cold reads" },
  { id: "lru", reads: "Depends on capacity", writes: "n/a", fresh: "n/a (eviction)", effort: "Low", risk: "Scan pollution" },
  { id: "lfu", reads: "Keeps popular keys", writes: "n/a", fresh: "n/a (eviction)", effort: "Low–medium", risk: "Slow to adapt" },
  { id: "ttl", reads: "n/a", writes: "n/a", fresh: "Bounded by TTL", effort: "Very low", risk: "Synchronised expiry" },
  { id: "event-invalidation", reads: "Fast", writes: "Normal + event", fresh: "Near real time", effort: "High", risk: "Lost or late events" },
  { id: "request-coalescing", reads: "Fast, one load per key", writes: "n/a", fresh: "n/a", effort: "Low", risk: "Shared failure" },
  { id: "multi-level", reads: "Fastest", writes: "Invalidate all levels", fresh: "L1 may lag", effort: "Medium–high", risk: "Per-instance staleness" },
];

/** "What do you need?" → which strategies to read first. */
export const chooser: { need: string; ids: string[] }[] = [
  { need: "A simple default for read-heavy data", ids: ["cache-aside", "ttl", "lru"] },
  { need: "I don't want cache logic in my call sites", ids: ["read-through"] },
  { need: "Hot keys must never take a cold miss", ids: ["refresh-ahead", "request-coalescing"] },
  { need: "Reads must reflect my writes", ids: ["write-through", "event-invalidation"] },
  { need: "Writes are the bottleneck", ids: ["write-back", "write-around"] },
  { need: "Memory is limited", ids: ["lru", "lfu"] },
  { need: "A cache stampede is hurting the database", ids: ["request-coalescing", "ttl", "refresh-ahead"] },
  { need: "Many servers share the same data", ids: ["event-invalidation", "multi-level"] },
];
