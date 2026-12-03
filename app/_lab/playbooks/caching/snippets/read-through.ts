import type { Db, User } from "./types";

/** The application only ever talks to this class. It loads misses by itself. */
export class ReadThroughCache {
  private store = new Map<string, User>();

  constructor(private loader: (id: string) => Promise<User | undefined>) {}

  async get(id: string): Promise<User | undefined> {
    const hit = this.store.get(id);
    if (hit) return hit;

    const user = await this.loader(id); // the cache loads, not the caller
    if (user) this.store.set(id, user);
    return user;
  }
}

/** Wiring: the loader is the only place that knows about the database. */
export const readThrough = (db: Db<User>) => new ReadThroughCache((id) => db.get(id));
