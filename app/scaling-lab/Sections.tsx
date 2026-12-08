/* Static written sections: no state, rendered on the server. */
const LADDER: [string, number][] = [
  ["L1 cache hit", 1],
  ["L2 cache hit", 4],
  ["L3 cache hit", 15],
  ["RAM read", 100],
  ["System call", 200],
  ["Thread context switch", 2000],
  ["NVMe read", 100_000],
  ["Same-datacenter round trip", 500_000],
  ["Simple DB query", 2_000_000],
  ["Client to server, same region", 30_000_000],
  ["Cross-continent round trip", 150_000_000],
];
function human(s: number) {
  if (s < 120) return `${s} s`;
  if (s < 7200) return `${Math.round(s / 60)} min`;
  if (s < 172800) return `${Math.round(s / 3600)} hours`;
  if (s < 86400 * 60) return `${Math.round(s / 86400)} days`;
  if (s < 86400 * 365 * 2) return `${(s / 86400 / 30.4).toFixed(0)} months`;
  return `${(s / 86400 / 365).toFixed(1)} years`;
}
const real = (ns: number) =>
  ns < 1000 ? `${ns} ns` : ns < 1e6 ? `${ns / 1000} µs` : `${ns / 1e6} ms`;

export function Ladder() {
  const max = Math.log10(2e8);
  return (
    <div className="sl-card sl-mt">
      <div className="sl-ladder">
        {LADDER.map(([n, ns]) => (
          <div key={n} style={{ display: "contents" }}>
            <div>{n}</div>
            <div>
              <div
                className={`bar${ns >= 1e6 ? " slow" : ns >= 1e4 ? " mid" : ""}`}
                style={{ width: `${Math.max(2, (Math.log10(ns + 1) / max) * 100).toFixed(1)}%` }}
              />
            </div>
            <div className="num">
              {real(ns)} → <b>{human(ns)}</b>
            </div>
          </div>
        ))}
      </div>
      <p style={{ marginBottom: 0 }}>
        Typical orders of magnitude, not benchmarks. Bars use a log scale. This gap is why async I/O
        exists: during one database round trip a core could run millions of instructions, so it
        should serve other requests instead of idling.
      </p>
    </div>
  );
}

export function Terms() {
  return (
    <div className="sl-card sl-scroll">
      <table>
        <thead>
          <tr>
            <th>Term</th>
            <th>What it is</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td className="k">Core</td>
            <td>
              One physical execution unit with its own L1/L2 cache. Runs one thread at a time (two
              with SMT, sharing its resources).
            </td>
          </tr>
          <tr>
            <td className="k">Logical CPU</td>
            <td>
              What the OS schedules onto. With SMT, 2 per core. SMT adds roughly 20–30% throughput,
              not 2×.
            </td>
          </tr>
          <tr>
            <td className="k">vCPU</td>
            <td>
              Cloud unit. On most x86 instances it is one hardware thread (half a core). On ARM
              instances such as Graviton it is a full core.
            </td>
          </tr>
          <tr>
            <td className="k">Process</td>
            <td>
              Own memory space and own runtime. Tens of MB for Node or Python. A crash stays inside
              it.
            </td>
          </tr>
          <tr>
            <td className="k">OS thread</td>
            <td>
              A schedulable flow inside a process. Shares memory. About 8 MB virtual stack reserved
              on Linux, a few µs per context switch.
            </td>
          </tr>
          <tr>
            <td className="k">Coroutine / promise</td>
            <td>
              Not an OS thing. A paused function the runtime resumes. Costs about a KB, no context
              switch. This is what <code>async/await</code> gives you.
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}

export function Compare() {
  return (
    <>
      <div className="sl-card sl-mt sl-scroll">
        <table>
          <thead>
            <tr>
              <th></th>
              <th>Fastify · Node.js</th>
              <th>FastAPI · Python</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="k">Runtime</td>
              <td>V8 with a JIT compiler. Plain JSON handlers are usually cheap in CPU.</td>
              <td>
                CPython interpreter. The same logic in pure Python typically costs several times
                more CPU per request.
              </td>
            </tr>
            <tr>
              <td className="k">Server and loop</td>
              <td>libuv event loop and Node&apos;s built-in HTTP parser.</td>
              <td>
                Uvicorn runs an asyncio loop (optionally uvloop). FastAPI is a framework on
                Starlette over ASGI.
              </td>
            </tr>
            <tr>
              <td className="k">Threads in one process</td>
              <td>
                1 JavaScript thread, plus a libuv pool of 4 threads (<code>UV_THREADPOOL_SIZE</code>
                ) for file system, DNS lookup, zlib and some crypto, plus V8 garbage collection
                helpers.
              </td>
              <td>
                1 loop thread, plus a pool of 40 threads (anyio) that runs your plain{" "}
                <code>def</code> endpoints.
              </td>
            </tr>
            <tr>
              <td className="k">Handler styles</td>
              <td>
                <code>async</code> handlers run on the loop. Sync code in them blocks everyone.
              </td>
              <td>
                <code>async def</code> runs on the loop (a blocking call freezes everyone). Plain{" "}
                <code>def</code> goes to the thread pool (a blocking call is safe, up to 40 at
                once).
              </td>
            </tr>
            <tr>
              <td className="k">Real parallel CPU in one process</td>
              <td>
                <code>worker_threads</code> run separate isolates in parallel on separate cores.
              </td>
              <td>
                The GIL lets one thread run Python bytecode at a time, so threads do not add CPU
                parallelism. Use processes. A free-threaded build exists but is opt-in.
              </td>
            </tr>
            <tr>
              <td className="k">Use all cores</td>
              <td>
                <code>node:cluster</code>, PM2, or one container per core.
              </td>
              <td>
                <code>uvicorn --workers N</code>, Gunicorn with Uvicorn workers, or one container
                per core.
              </td>
            </tr>
            <tr>
              <td className="k">Validate and serialize</td>
              <td>JSON Schema via Ajv. Response schemas enable fast-json-stringify.</td>
              <td>Pydantic v2, with its core written in Rust.</td>
            </tr>
            <tr>
              <td className="k">Memory when scaled</td>
              <td colSpan={2}>
                Each worker is a full copy of the runtime plus your code and caches, so N workers
                means roughly N× memory. In-process caches are per worker, not shared.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="sl-grid sl-g2 sl-mt">
        <pre aria-label="Fastify examples">{`// Fastify (Node.js)
// Good: await frees the loop while the DB works
app.get('/user/:id', async (req) => {
  return db.query('select * from users where id=$1', [req.params.id]);
});

// Bad: sync CPU work stops every other request
app.post('/hash', async (req) => bcrypt.hashSync(req.body.pw, 12));

// Better: hand CPU work to worker threads
const pool = new Piscina({ filename: './hash-worker.js' });
app.post('/hash', async (req) => pool.run(req.body.pw));

// Use every core: one process per core (cluster / PM2 / k8s replicas)`}</pre>
        <pre aria-label="FastAPI examples">{`# FastAPI (Python)
# Good: awaitable driver, loop stays free
@app.get("/user/{id}")
async def user(id: int):
    return await db.fetch_one("select * from users where id=:id", {"id": id})

# Plain def runs in the 40-thread pool: blocking libs are fine here
@app.get("/report")
def report():
    return requests.get(URL).json()

# Bad: blocks the loop for every request
@app.get("/nap")
async def nap():
    time.sleep(1)

# CPU heavy: ProcessPoolExecutor, a task queue, or another service
# Use every core: uvicorn app:app --workers 4`}</pre>
      </div>
    </>
  );
}

const PITFALLS: [string, string][] = [
  [
    "Blocking inside the loop",
    "Sync file reads, requests.get or time.sleep in async def, big JSON.parse, regex backtracking, sync bcrypt. One slow call delays every request on that process and the core looks idle while latency climbs.",
  ],
  [
    "CPU work on threads in Python",
    "Putting heavy computation in def endpoints or ThreadPoolExecutor feels parallel but the GIL serialises it. Use a process pool, a task queue, or a native library that releases the GIL.",
  ],
  [
    "Hidden CPU costs",
    "TLS handshakes, gzip or brotli compression, JSON serialisation of big responses, ORM object hydration, logging and garbage collection. These are real core time, and they all run in your process or on the same machine.",
  ],
  [
    "Unbounded concurrency",
    "Async makes it easy to start 10,000 DB calls at once. Pools and database connection limits become the bottleneck, then timeouts cause retries that make it worse. Cap concurrency and set timeouts.",
  ],
  [
    "Cgroup CPU throttling",
    "A container limit smaller than the threads you run causes periodic stalls. Prefer requests close to limits for latency-sensitive services, and watch the throttled-time metric.",
  ],
  [
    "Not measuring the loop",
    "Track event loop lag (perf_hooks.monitorEventLoopDelay in Node, asyncio slow-callback debug logging in Python), per-core CPU, run-queue length and p99. Average CPU alone hides a saturated single loop.",
  ],
];
export function Pitfalls() {
  return (
    <div className="sl-grid sl-g2 sl-mt">
      {PITFALLS.map(([t, d]) => (
        <div className="sl-card" key={t}>
          <h3>{t}</h3>
          <p>{d}</p>
        </div>
      ))}
    </div>
  );
}

export function Blueprint() {
  return (
    <div className="sl-grid sl-g2 sl-mt">
      <pre aria-label="Backend deployment and HPA">{`# backend: one uvicorn process per pod, scale with replicas
apiVersion: apps/v1
kind: Deployment
metadata: { name: api }
spec:
  replicas: 3
  template:
    spec:
      topologySpreadConstraints:
      - maxSkew: 1
        topologyKey: topology.kubernetes.io/zone
        whenUnsatisfiable: ScheduleAnyway
        labelSelector: { matchLabels: { app: api } }
      containers:
      - name: api
        image: myacr.azurecr.io/api:1.0
        command: ["uvicorn","app.main:app","--host","0.0.0.0","--port","8000"]
        resources:
          requests: { cpu: "1", memory: 512Mi }
          limits:   { memory: 512Mi }   # no CPU limit: avoids CFS throttling
        readinessProbe: { httpGet: { path: /healthz, port: 8000 } }
---
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata: { name: api }
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 80
  metrics:
  - type: Resource
    resource:
      name: cpu
      target: { type: Utilization, averageUtilization: 65 }
  behavior:
    scaleUp:   { stabilizationWindowSeconds: 0 }
    scaleDown: { stabilizationWindowSeconds: 300 }
---
apiVersion: policy/v1
kind: PodDisruptionBudget
metadata: { name: api }
spec:
  minAvailable: 2
  selector: { matchLabels: { app: api } }`}</pre>
      <pre aria-label="Celery worker and KEDA">{`# celery worker: scale on queue length, not CPU
apiVersion: apps/v1
kind: Deployment
metadata: { name: celery-default }
spec:
  replicas: 1
  template:
    spec:
      containers:
      - name: worker
        image: myacr.azurecr.io/api:1.0
        command: ["celery","-A","app.celery","worker",
                  "-Q","default","-c","2",
                  "--prefetch-multiplier=1","-O","fair"]
        resources:
          requests: { cpu: "2", memory: 1Gi }
          limits:   { memory: 1Gi }
---
apiVersion: keda.sh/v1alpha1
kind: ScaledObject
metadata: { name: celery-default }
spec:
  scaleTargetRef: { name: celery-default }
  minReplicaCount: 1
  maxReplicaCount: 100
  cooldownPeriod: 120
  triggers:
  - type: rabbitmq
    metadata:
      queueName: default
      mode: QueueLength
      value: "100"
      hostFromEnv: RABBITMQ_URL

# celery settings that matter at scale
# task_acks_late = True        retry tasks if a pod dies mid-task
# worker_max_tasks_per_child   recycle processes, caps memory leaks
# one Beat pod only (replicas: 1), never scaled
# CPU-bound tasks: prefork, concurrency = CPU request
# I/O-bound tasks: gevent pool, concurrency 100+

# node pools + autoscaler
az aks update -g rg -n aks --enable-keda
az aks nodepool add -g rg --cluster-name aks -n api \\
   --zones 1 2 3 --node-vm-size Standard_D8s_v5 \\
   --enable-cluster-autoscaler --min-count 3 --max-count 30
az aks nodepool add -g rg --cluster-name aks -n workers \\
   --priority Spot --eviction-policy Delete --spot-max-price -1 \\
   --enable-cluster-autoscaler --min-count 0 --max-count 40`}</pre>
    </div>
  );
}

export function Rules() {
  return (
    <>
      <div className="sl-card sl-mt sl-scroll">
        <table>
          <thead>
            <tr>
              <th>Tier</th>
              <th>Start</th>
              <th>Vertical breakpoint</th>
              <th>Then</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="k">Backend pods (stateless)</td>
              <td>1 pod, 1 vCPU, 1 uvicorn process</td>
              <td>
                Reached early. HA needs 2+ pods on day one, and one event loop uses one core, so
                more cores per pod means more processes per pod.
              </td>
              <td>
                Horizontal: HPA on CPU at ~65%. Keep pods 1–4 vCPU for fast rollouts and a small
                blast radius.
              </td>
            </tr>
            <tr>
              <td className="k">Frontend</td>
              <td>Static build in nginx</td>
              <td>Rarely. Static files barely cost CPU.</td>
              <td>Push the bundle to a CDN (Front Door). Only SSR needs real pods.</td>
            </tr>
            <tr>
              <td className="k">Celery workers</td>
              <td>1 pod, concurrency = vCPU</td>
              <td>
                When one worker pod would need more than ~8 vCPU, or when one slow task type starves
                the others.
              </td>
              <td>
                Split queues by workload, then KEDA on queue length. Spot nodes for non-urgent
                queues.
              </td>
            </tr>
            <tr>
              <td className="k">Broker</td>
              <td>Redis shared with the cache</td>
              <td>
                When tasks/s times operations per task nears what one Redis can do, or when you need
                durability.
              </td>
              <td>Separate Redis for cache, RabbitMQ cluster or Service Bus for tasks.</td>
            </tr>
            <tr>
              <td className="k">PostgreSQL (stateful)</td>
              <td>2 vCPU flexible server</td>
              <td>
                Last. Scale up to 16–32 vCPU first; it is simple and keeps transactions simple.
              </td>
              <td>
                Read replicas for reads, PgBouncer for connections, then partitioning or sharding
                for writes.
              </td>
            </tr>
            <tr>
              <td className="k">Cache</td>
              <td>Skip or share with the broker</td>
              <td>One Redis does on the order of 100K ops/s.</td>
              <td>
                Cluster mode with shards. A good hit rate cuts DB and CPU load for every tier behind
                it.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="sl-callout">
        <p>
          <b>Rule of thumb.</b> Stateless tiers go horizontal early because it is cheap and gives
          high availability. Stateful tiers stay vertical as long as possible because splitting
          state is the hardest change you will ever make. Horizontal pods push the bottleneck
          downstream: more pods means more database connections, so add PgBouncer before it hurts.
        </p>
      </div>
    </>
  );
}
