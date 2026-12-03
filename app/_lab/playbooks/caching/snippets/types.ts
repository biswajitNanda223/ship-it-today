/** The few building blocks every example below uses. */
export interface User {
  id: string;
  name: string;
}

/** A fast, in-memory cache (think: a Map with optional expiry). */
export interface Cache<V> {
  get(key: string): V | undefined;
  set(key: string, value: V, ttlMs?: number): void;
  delete(key: string): void;
}

/** The slow source of truth (think: a SQL table). */
export interface Db<V> {
  get(id: string): Promise<V | undefined>;
  save(id: string, value: V): Promise<void>;
}
