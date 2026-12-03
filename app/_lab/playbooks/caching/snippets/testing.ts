/* Test helpers only: not shown on the page. */
import type { Cache, Db, User } from "./types";

export class FakeClock {
  t = 0;
  now = () => this.t;
  advance(ms: number) {
    this.t += ms;
  }
}

export class MemoryCache<V> implements Cache<V> {
  readonly store = new Map<string, { value: V; expiresAt: number }>();
  constructor(private now: () => number = () => 0) {}
  get(key: string) {
    const e = this.store.get(key);
    if (!e) return undefined;
    if (e.expiresAt && this.now() >= e.expiresAt) {
      this.store.delete(key);
      return undefined;
    }
    return e.value;
  }
  set(key: string, value: V, ttlMs?: number) {
    this.store.set(key, { value, expiresAt: ttlMs ? this.now() + ttlMs : 0 });
  }
  delete(key: string) {
    this.store.delete(key);
  }
}

export class MemoryDb implements Db<User> {
  rows = new Map<string, User>();
  reads = 0;
  writes = 0;
  failNextSave = false;
  constructor(seed: User[] = []) {
    seed.forEach((u) => this.rows.set(u.id, u));
  }
  async get(id: string) {
    this.reads++;
    await Promise.resolve();
    return this.rows.get(id);
  }
  async save(id: string, value: User) {
    await Promise.resolve();
    if (this.failNextSave) {
      this.failNextSave = false;
      throw new Error("db down");
    }
    this.writes++;
    this.rows.set(id, value);
  }
}

export const ada: User = { id: "1", name: "Ada" };
