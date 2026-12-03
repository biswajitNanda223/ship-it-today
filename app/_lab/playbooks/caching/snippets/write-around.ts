import type { Cache, Db, User } from "./types";

export class WriteAroundStore {
  constructor(
    private cache: Cache<User>,
    private db: Db<User>,
  ) {}

  /** Writes go straight to the database and never fill the cache. */
  async save(user: User): Promise<void> {
    await this.db.save(user.id, user);
    this.cache.delete(`user:${user.id}`); // drop any older copy
  }

  /** Only data that is actually read gets cached. */
  async get(id: string): Promise<User | undefined> {
    const key = `user:${id}`;
    const cached = this.cache.get(key);
    if (cached) return cached;
    const user = await this.db.get(id);
    if (user) this.cache.set(key, user, 60_000);
    return user;
  }
}
