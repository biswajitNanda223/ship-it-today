export interface Question {
  id: string;
  module: string;
  lesson: string;
  q: string;
  options: string[];
  answer: number;
  why: string;
}

const Q = (id: string, module: string, lesson: string, q: string, options: string[], answer: number, why: string): Question => ({ id, module, lesson, q, options, answer, why });

export const questions: Question[] = [
  Q("lat1", "Foundations", "latency-throughput", "A service answers each request in 50 ms using one worker. What is its maximum throughput per worker?", ["5 requests/s", "20 requests/s", "50 requests/s", "500 requests/s"], 1, "1 s ÷ 0.05 s = 20 requests per second. Latency is time per request; throughput is requests per second."),
  Q("lat2", "Foundations", "latency-throughput", "Why does latency climb sharply as utilisation approaches 100%?", ["CPUs slow down when hot", "Requests start queueing behind each other", "Networks drop more packets", "Caches evict entries"], 1, "Near capacity, even small bursts form queues, and waiting time dominates service time."),
  Q("lat3", "Foundations", "latency-throughput", "Which metric best captures what unlucky users experience?", ["Mean latency", "Minimum latency", "p99 latency", "Throughput"], 2, "Averages hide the slow tail. p95 and p99 show what a meaningful fraction of users actually see."),
  Q("nap1", "Foundations", "napkin-math", "10 million requests a day is roughly how many per second on average?", ["~12", "~115", "~1,150", "~11,500"], 1, "10,000,000 ÷ 86,400 ≈ 115 requests per second."),
  Q("nap2", "Foundations", "napkin-math", "Why size capacity for the peak rather than the average?", ["Peaks cost less", "Users arrive unevenly and overload happens at the peak", "Averages are inaccurate", "Servers can't idle"], 1, "Traffic varies through the day; capacity must cover the busiest period (often ~3× average)."),
  Q("hor1", "Scaling", "vertical-vs-horizontal", "Which is a main drawback of scaling vertically?", ["Needs a load balancer", "There is a hard ceiling and one failure domain", "Requires stateless code", "Adds network latency"], 1, "A single large machine can only grow so far and, if it fails, everything fails."),
  Q("sta1", "Scaling", "stateless-services", "Why are sticky sessions a weak fix for in-memory session state?", ["They are insecure by default", "They defeat even load balancing and lose state when a server dies", "They need HTTPS", "They disable caching"], 1, "Pinning users to servers unbalances load and ties their state to one machine's survival."),
  Q("lb1", "Scaling", "load-balancing", "What does a load balancer's health check let it do?", ["Encrypt traffic", "Stop sending traffic to failed servers", "Compress responses", "Cache pages"], 1, "Failed servers are removed from rotation, turning a failure into a capacity reduction."),
  Q("lb2", "Scaling", "load-balancing", "Which policy suits requests of very different cost?", ["Round robin", "Least connections", "Random", "Alphabetical"], 1, "Least-connections sends work to the least busy server, avoiding piling slow requests on one."),
  Q("cac1", "Scaling", "caching", "In cache-aside, what happens on a miss?", ["Return an error", "Read the database, return it, and store it in the cache", "Block until the TTL ends", "Write the cache to disk"], 1, "The application loads from the source of truth and populates the cache for later requests."),
  Q("cac2", "Scaling", "caching", "A popular key expires and hundreds of requests hit the database at once. This is a…", ["Cache stampede", "Deadlock", "Split brain", "Hot partition"], 0, "Prevent it with single-flight rebuilds, TTL jitter or early refresh."),
  Q("cdn1", "Scaling", "cdn", "What is the main benefit of an origin shield?", ["Encrypts the origin", "Collapses many edge misses into one origin fetch", "Hides the IP address only", "Compresses images"], 1, "Edges ask the shield first, so the origin sees one request instead of one per location."),
  Q("sql1", "Data & Storage", "sql-vs-nosql", "When is a relational database usually the best default?", ["When queries are varied and correctness matters", "When data is only ever read by key", "When there is no schema", "When writes are huge"], 0, "Joins, constraints and ACID transactions make SQL a strong default for varied queries and correctness."),
  Q("idx1", "Data & Storage", "indexes", "An index on (country, created_at) helps which query?", ["WHERE created_at > ?", "WHERE country = ? AND created_at > ?", "WHERE city = ?", "ORDER BY id"], 1, "A composite index is usable from its leftmost column. Date alone can't use it efficiently."),
  Q("idx2", "Data & Storage", "indexes", "What is the cost of adding many indexes?", ["Slower reads", "Slower writes and more storage", "Lower consistency", "More joins"], 1, "Every write must update every index."),
  Q("shd1", "Data & Storage", "sharding", "What is the risk of sharding by sequential ID or timestamp?", ["Too many shards", "All new writes hit the newest shard", "Joins become impossible", "Data is lost"], 1, "Monotonic keys concentrate recent writes on one shard, a hot spot."),
  Q("chs1", "Data & Storage", "consistent-hashing", "When a server is added to a consistent-hash ring of N servers, roughly how many keys move?", ["All of them", "About half", "About 1/N", "None"], 2, "Only the arc the new node takes over changes owner: about 1/N of the keys."),
  Q("rep1", "Data & Storage", "replication", "What can go wrong when reading from an asynchronous replica?", ["Nothing", "You may see stale data", "The leader crashes", "Writes are rejected"], 1, "Replicas lag behind the leader, so a read can miss a recent write."),
  Q("cap1", "Data & Storage", "cap-consistency", "During a network partition, a system that rejects writes on the minority side is choosing…", ["Availability", "Consistency", "Latency", "Durability"], 1, "Refusing to serve rather than risk divergence is the CP choice."),
  Q("uid1", "Data & Storage", "unique-ids", "What does a Snowflake-style ID put first so IDs sort by creation time?", ["Machine ID", "Sequence number", "Timestamp", "Random bits"], 2, "The high bits hold the timestamp, so numeric order follows time order."),
  Q("api1", "Communication", "rest-rpc-graphql", "Which style lets a client request exactly the fields it needs in one round trip?", ["REST", "GraphQL", "SOAP", "FTP"], 1, "GraphQL lets the client describe the data shape in one query."),
  Q("que1", "Communication", "queues", "Why must queue consumers be idempotent?", ["Queues are slow", "Delivery is at-least-once, so a job can run twice", "Messages are encrypted", "Workers share memory"], 1, "Retries and redelivery mean the same job may be processed more than once."),
  Q("pub1", "Communication", "pub-sub", "What is the main benefit of publish/subscribe?", ["Strong ordering everywhere", "Publishers don't need to know their consumers", "No network needed", "Smaller messages"], 1, "Decoupling lets you add consumers without changing the publisher."),
  Q("rat1", "Reliability", "rate-limiting", "What does a token bucket allow that a fixed rate does not?", ["Unlimited traffic", "Short bursts up to the bucket size", "Faster refill", "No rejections"], 1, "Bucket size sets the permitted burst; refill rate sets the sustained limit."),
  Q("ret1", "Reliability", "retries-timeouts", "Why add jitter to exponential backoff?", ["To make retries slower", "So many clients don't retry in lockstep", "To encrypt requests", "To avoid timeouts"], 1, "Random spread prevents synchronised retry waves from hammering a recovering service."),
  Q("cir1", "Reliability", "circuit-breakers", "When a circuit breaker is OPEN, calls…", ["Go through normally", "Fail immediately without calling the dependency", "Retry forever", "Are queued indefinitely"], 1, "Failing fast frees threads and gives the dependency room to recover."),
  Q("mon1", "Architecture", "monolith-vs-microservices", "Which is a good reason to extract a microservice?", ["It's trendy", "One component needs independent scaling or a separate team", "To avoid testing", "To use more languages"], 1, "Split along proven seams: independent scaling, ownership or availability needs."),
];

export const practiceModules = [...new Set(questions.map((q) => q.module))];
