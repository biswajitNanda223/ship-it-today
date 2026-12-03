import type { Cache, Db, User } from "./types";

export class WriteThroughStore {
  constructor(
    private cache: Cache<User>,
    private db: Db<User>,
  ) {}

  async save(user: User): Promise<void> {
    await this.db.save(user.id, user); // 1. make it durable first
    this.cache.set(`user:${user.id}`, user); // 2. then update the cache, so it never holds unsaved data
  }

  async get(id: string): Promise<User | undefined> {
    return this.cache.get(`user:${id}`) ?? this.db.get(id);
  }
}
