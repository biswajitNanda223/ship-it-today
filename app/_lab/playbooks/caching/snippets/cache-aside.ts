import type { Cache, Db, User } from "./types";

export class UserRepository {
  constructor(
    private cache: Cache<User>,
    private db: Db<User>,
  ) {}

  /** Read: look in the cache first, load from the database on a miss. */
  async get(id: string): Promise<User | undefined> {
    const key = `user:${id}`;
    const cached = this.cache.get(key);
    if (cached !== undefined) return cached; // 1. hit: done

    const user = await this.db.get(id); // 2. miss: the application loads it
    if (user) this.cache.set(key, user, 60_000); // 3. remember it for next time
    return user;
  }

  /** Write: update the source of truth, then drop the stale copy. */
  async update(user: User): Promise<void> {
    await this.db.save(user.id, user);
    this.cache.delete(`user:${user.id}`);
  }
}
