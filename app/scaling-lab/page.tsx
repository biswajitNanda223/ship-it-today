import type { Metadata } from "next";
import { Machine, RequestPath, ScaleCalc } from "./GuideWidgets";
import { Simulator } from "./Simulator";
import { Compare, Ladder, Pitfalls, Terms } from "./Sections";
import { SubNav } from "./SubNav";

export const metadata: Metadata = {
  title: "CPU cores and async — Scaling Lab",
  description:
    "How a CPU core, a thread and an event loop serve requests, followed through the network and kernel, with a live Fastify vs FastAPI simulator.",
};

const sections = [
  ["machine", "The machine"],
  ["ladder", "Time scale"],
  ["path", "One request"],
  ["sim", "Simulator"],
  ["compare", "Fastify vs FastAPI"],
  ["scale", "Scaling plan"],
  ["pitfalls", "Pitfalls"],
] as const;

export default function CpuAsyncPage() {
  return (
    <>
      <header className="sl-hero shell">
        <span className="sl-kicker">Scaling Lab · backend scaling, end to end</span>
        <h1>
          How a CPU core <em>actually serves</em> your requests
        </h1>
        <p>
          From the network cable to your handler and back. Learn what a core, a thread and an event
          loop really are, then use the simulator to see why Fastify and FastAPI hit their ceilings
          at different points.
        </p>
      </header>
      <SubNav sections={sections} ariaLabel="Sections on this page" />
      <div className="shell">
        <section id="machine" className="sl-sec">
          <span className="sl-kicker">1 · The machine</span>
          <h2>A core runs one instruction stream at a time</h2>
          <p className="sl-sub">
            Everything in scaling follows from this. A core executes one thread at any instant.
            Everything else waits in a queue for its turn.
          </p>
          <div className="sl-grid sl-g2 sl-mt">
            <Machine />
            <Terms />
          </div>
          <div className="sl-callout">
            <p>
              <b>Containers.</b> A Kubernetes or Docker CPU limit of <code>2</code> is a time budget
              (200 ms of CPU per 100 ms window), not two pinned cores. Runtime helpers like{" "}
              <code>os.cpu_count()</code> can still report the host&apos;s core count, so check what
              your runtime returns before sizing worker counts from it. Hitting the quota freezes
              all your threads until the next window, which shows up as p99 latency spikes.
            </p>
          </div>
        </section>

        <section id="ladder" className="sl-sec">
          <span className="sl-kicker">2 · Time scale</span>
          <h2>Your CPU is fast. Everything it waits for is not.</h2>
          <p className="sl-sub">
            Slow the clock down so one nanosecond lasts one second. The right-hand column is how
            long the CPU would feel it waits.
          </p>
          <Ladder />
        </section>

        <section id="path" className="sl-sec">
          <span className="sl-kicker">3 · One request, end to end</span>
          <h2>Follow a single request across the whole stack</h2>
          <p className="sl-sub">
            Step through what happens between a user&apos;s click and your JSON response, and see
            which component&apos;s CPU is working at each point.
          </p>
          <div className="sl-mt">
            <RequestPath />
          </div>
          <div className="sl-callout">
            <p>
              <b>The key insight.</b> Your process&apos;s CPU is a tiny share of request latency,
              yet it is the only scarce resource you control. Throughput is capped by CPU
              milliseconds per request, while latency is mostly waiting. Scaling means keeping cores
              busy with useful work and never letting a core sit behind a blocked loop.
            </p>
          </div>
        </section>

        <section id="sim" className="sl-sec">
          <span className="sl-kicker">4 · Simulator</span>
          <h2>Break it yourself</h2>
          <p className="sl-sub">
            Requests arrive at random, each needing CPU time and I/O wait. Pick how the server runs
            them and push the load until it saturates. The model steps 1 ms at a time and shares
            cores fairly when more work is runnable than cores exist. Its rules are unit-tested
            against the ceilings shown here.
          </p>
          <Simulator />
        </section>

        <section id="compare" className="sl-sec">
          <span className="sl-kicker">5 · Fastify vs FastAPI</span>
          <h2>Same idea, different engine room</h2>
          <p className="sl-sub">
            Both use a single-threaded event loop for network I/O. They differ in what happens when
            you need more than one core, and what happens to code that blocks.
          </p>
          <Compare />
        </section>

        <section id="scale" className="sl-sec">
          <span className="sl-kicker">6 · Scaling plan</span>
          <h2>Size it with arithmetic before you guess</h2>
          <ScaleCalc />
          <div className="sl-grid sl-g3 sl-mt">
            <div className="sl-card">
              <h3>1 · Measure CPU per request</h3>
              <p>
                Cores needed = requests/s × CPU seconds per request ÷ target utilisation. Leave
                headroom of 30–40% so bursts and garbage collection do not push latency into a
                queue.
              </p>
            </div>
            <div className="sl-card">
              <h3>2 · One process per core</h3>
              <p>
                A single event loop can only use one core. For CPU-bound or async I/O services,
                start about one worker per core. More workers than cores adds memory and context
                switches without adding throughput.
              </p>
            </div>
            <div className="sl-card">
              <h3>3 · Count in-flight work</h3>
              <p>
                Little&apos;s law: in-flight = requests/s × seconds each takes. That number sizes DB
                pool connections, file descriptors and thread pools. Total connections = workers ×
                pool size, and must stay under the database limit.
              </p>
            </div>
          </div>
        </section>

        <section id="pitfalls" className="sl-sec">
          <span className="sl-kicker">7 · Pitfalls</span>
          <h2>What breaks in production</h2>
          <Pitfalls />
        </section>

        <p className="sl-foot">
          The simulator is a simplified teaching model: fair CPU sharing, random arrivals, no cache
          effects, garbage collection or network jitter. Latency and cost numbers on this page are
          typical orders of magnitude, so measure your own service.
        </p>
      </div>
    </>
  );
}
