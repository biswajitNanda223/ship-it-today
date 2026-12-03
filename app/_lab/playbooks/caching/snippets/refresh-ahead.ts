import type { User } from "./types";

type Entry = { value: User; expiresAt: number; refreshAt: number };

export class RefreshAheadCache {
  private entries = new Map<string, Entry>();
  private refreshing = new Map<string, Promise<User | undefined>>();

  constructor(
    private load: (id: string) => Promise<User | undefined>,
    private ttlMs = 60_000,
    private refreshAfter = 0.8, // start reloading once 80% of the TTL has passed
    private now = () => Date.now(),
  ) {}

  async get(id: string): Promise<User | undefined> {
    const entry = this.entries.get(id);
    const t = this.now();

    if (entry && t < entry.expiresAt) {
      // Still fresh enough to serve. If it is getting old, reload in the background.
      if (t >= entry.refreshAt) this.refresh(id).catch(() => undefined); // keep serving the old value if it fails
      return entry.value;
    }
    return this.refresh(id); // cold or expired: the caller has to wait
  }

  private refresh(id: string): Promise<User | undefined> {
    const running = this.refreshing.get(id);
    if (running) return running; // one reload per key at a time

    const job = this.load(id)
      .then((user) => {
        if (user) {
          const t = this.now();
          this.entries.set(id, { value: user, expiresAt: t + this.ttlMs, refreshAt: t + this.ttlMs * this.refreshAfter });
        }
        return user;
      })
      .finally(() => this.refreshing.delete(id));
    this.refreshing.set(id, job);
    return job;
  }
}
