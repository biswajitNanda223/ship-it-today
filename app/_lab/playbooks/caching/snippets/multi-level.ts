import type { Cache, Db, User } from "./types";

export class TwoLevelCache {
  constructor(
    private l1: Cache<User>, // tiny, in this process: nanoseconds
    private l2: Cache<User>, // shared (Redis): about a millisecond
    private db: Db<User>, // the source of truth: many milliseconds
  ) {}

  async get(id: string): Promise<User | undefined> {
    const key = `user:${id}`;

    const fast = this.l1.get(key);
    if (fast) return fast;

    const shared = this.l2.get(key);
    if (shared) {
      this.l1.set(key, shared, 5_000); // promote into the faster level
      return shared;
    }

    const user = await this.db.get(id);
    if (user) {
      this.l2.set(key, user, 300_000);
      this.l1.set(key, user, 5_000); // short TTL: every instance has its own L1
    }
    return user;
  }

  async update(user: User): Promise<void> {
    await this.db.save(user.id, user);
    this.l2.delete(`user:${user.id}`);
    this.l1.delete(`user:${user.id}`);
  }
}
