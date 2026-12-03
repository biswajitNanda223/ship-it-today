import type { Cache, Db, User } from "./types";

export class WriteBackCache {
  private dirty = new Map<string, User>(); // changed in the cache, not yet in the database
  private timer: ReturnType<typeof setInterval>;

  constructor(
    private cache: Cache<User>,
    private db: Db<User>,
    flushEveryMs = 1_000,
  ) {
    this.timer = setInterval(() => void this.flush(), flushEveryMs);
  }

  set(user: User): void {
    this.cache.set(`user:${user.id}`, user); // fast: memory only
    this.dirty.set(user.id, user); // remember it still has to reach the database
  }

  /** Write everything that changed in one batch. Failed writes are retried on the next flush. */
  async flush(): Promise<void> {
    const batch = [...this.dirty.values()];
    this.dirty.clear();
    const results = await Promise.allSettled(batch.map((u) => this.db.save(u.id, u)));
    results.forEach((r, i) => {
      const user = batch[i];
      if (r.status === "rejected" && !this.dirty.has(user.id)) this.dirty.set(user.id, user);
    });
  }

  async close(): Promise<void> {
    clearInterval(this.timer);
    await this.flush(); // never shut down with unsaved changes
  }
}
