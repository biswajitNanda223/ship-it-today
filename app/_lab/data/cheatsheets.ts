export interface Sheet {
  id: string;
  title: string;
  blurb: string;
  /** a table (rows of [label, value, note?]) or plain bullet rules */
  table?: [string, string, string?][];
  rules?: string[];
}

export const sheets: Sheet[] = [
  {
    id: "latency",
    title: "Latency numbers",
    blurb: "Orders of magnitude worth memorising. Exact values vary, ratios don't.",
    table: [
      ["L1 cache reference", "~1 ns"],
      ["Main memory reference", "~100 ns"],
      ["SSD random read", "~100 µs"],
      ["Round trip in the same data centre", "~0.5 ms"],
      ["Read 1 MB sequentially from SSD", "~1 ms"],
      ["Disk seek (spinning)", "~10 ms"],
      ["Round trip US ↔ Europe", "~80–100 ms"],
      ["DNS lookup (uncached)", "~20–120 ms"],
    ],
  },
  {
    id: "capacity",
    title: "Capacity rules of thumb",
    blurb: "Back-of-envelope conversions for quick estimates.",
    table: [
      ["Seconds in a day", "≈ 86,400", "round to 10⁵"],
      ["1M requests/day", "≈ 12 req/s"],
      ["1B requests/day", "≈ 11,600 req/s"],
      ["Peak vs average", "≈ 2–3×"],
      ["1 KB × 1M records", "≈ 1 GB"],
      ["One web server", "≈ 1k–10k req/s", "depends on work per request"],
      ["One SQL node", "≈ 1k–10k simple queries/s"],
      ["Redis single node", "≈ 100k ops/s"],
    ],
  },
  {
    id: "nines",
    title: "Availability",
    blurb: "What each 'nine' allows in a year.",
    table: [
      ["99%", "3.65 days / year"],
      ["99.9%", "8.8 hours / year"],
      ["99.95%", "4.4 hours / year"],
      ["99.99%", "52.6 minutes / year"],
      ["99.999%", "5.3 minutes / year"],
    ],
    rules: ["Serial dependencies multiply availability: two 99.9% services in a chain give about 99.8%.", "Redundant replicas make failures independent, which raises availability."],
  },
  {
    id: "scaling",
    title: "Scaling patterns",
    blurb: "The usual order of moves as load grows.",
    rules: ["Measure first: find the actual bottleneck.", "Cache reads before sharding writes.", "Make the web tier stateless, then add machines.", "Add read replicas for read-heavy databases.", "Move slow work to queues and workers.", "Shard only when one primary can't take the writes.", "Put static and cacheable content on a CDN."],
  },
  {
    id: "caching",
    title: "Caching rules",
    blurb: "What to cache, and how to keep it honest.",
    rules: ["Cache what is read often, expensive, and tolerant of slight staleness.", "Always set a TTL, even if you also invalidate.", "Jitter TTLs and use single-flight to avoid stampedes.", "Prefer cache-aside; delete on write instead of updating.", "Fingerprint static filenames so they can be cached for a year.", "Measure the hit rate, a cache under 80% may not earn its keep."],
  },
  {
    id: "http",
    title: "HTTP status codes",
    blurb: "The ones worth knowing by heart.",
    table: [
      ["200 / 201 / 204", "OK · Created · No content"],
      ["301 / 302 / 304", "Moved · Found · Not modified"],
      ["400 / 401 / 403", "Bad request · Unauthenticated · Forbidden"],
      ["404 / 409 / 429", "Not found · Conflict · Too many requests"],
      ["500 / 502 / 503 / 504", "Server error · Bad gateway · Unavailable · Timeout"],
    ],
  },
  {
    id: "consistency",
    title: "Consistency & CAP",
    blurb: "Pick the guarantee the operation needs.",
    table: [
      ["Strong", "Every read sees the latest write", "payments, inventory"],
      ["Read-your-writes", "You see your own updates", "profiles"],
      ["Eventual", "Replicas converge if writes stop", "feeds, counters"],
    ],
    rules: ["Partitions happen, so the real choice during one is consistency vs availability.", "Choose per operation, not per system."],
  },
  {
    id: "reliability",
    title: "Reliability patterns",
    blurb: "Keep failures small.",
    rules: ["Every network call needs a timeout.", "Retry only transient failures, with backoff and jitter.", "Make retried operations idempotent.", "Use circuit breakers and bulkheads between services.", "Degrade gracefully: decide the fallback in advance.", "Rate-limit and shed load before you collapse."],
  },
  {
    id: "databases",
    title: "Choosing a database",
    blurb: "Match the store to the access pattern.",
    table: [
      ["Relational", "Varied queries, transactions", "PostgreSQL, MySQL"],
      ["Key-value", "Lookup by key, caches, sessions", "Redis, DynamoDB"],
      ["Document", "Nested objects read as a unit", "MongoDB"],
      ["Wide-column", "Huge write-heavy time series", "Cassandra"],
      ["Search", "Full-text and relevance", "Elasticsearch, OpenSearch"],
      ["Object store", "Blobs and media", "S3, GCS"],
    ],
  },
];
