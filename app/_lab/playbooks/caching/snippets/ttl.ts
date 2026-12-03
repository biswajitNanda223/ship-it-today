export class TtlCache<V> {
  private map = new Map<string, { value: V; expiresAt: number }>();

  constructor(private now: () => number = Date.now) {}

  set(key: string, value: V, ttlMs: number): void {
    this.map.set(key, { value, expiresAt: this.now() + ttlMs });
  }

  /** Lazy expiry: an old entry is noticed (and removed) when someone asks for it. */
  get(key: string): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (this.now() >= entry.expiresAt) {
      this.map.delete(key);
      return undefined;
    }
    return entry.value;
  }

  /** Remove everything that has expired. Run it on a timer so unread keys don't linger. */
  sweep(): number {
    let removed = 0;
    for (const [key, entry] of this.map) {
      if (this.now() >= entry.expiresAt) {
        this.map.delete(key);
        removed++;
      }
    }
    return removed;
  }

  snapshot(): { key: string; remainingMs: number }[] {
    return [...this.map].map(([key, e]) => ({ key, remainingMs: Math.max(0, e.expiresAt - this.now()) }));
  }
}
