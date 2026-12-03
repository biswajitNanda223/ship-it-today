export class LfuCache<V> {
  private map = new Map<string, { value: V; hits: number }>();

  constructor(private capacity: number) {}

  get(key: string): V | undefined {
    const entry = this.map.get(key);
    if (!entry) return undefined;
    entry.hits++; // popularity goes up on every read
    return entry.value;
  }

  set(key: string, value: V): void {
    const entry = this.map.get(key);
    if (entry) {
      entry.value = value;
      entry.hits++;
      return;
    }
    if (this.map.size >= this.capacity) this.evict();
    this.map.set(key, { value, hits: 1 });
  }

  /** Remove the entry with the fewest hits (the oldest one wins a tie). */
  private evict(): void {
    let victim: string | undefined;
    let fewest = Infinity;
    for (const [key, entry] of this.map) {
      if (entry.hits < fewest) {
        fewest = entry.hits;
        victim = key;
      }
    }
    if (victim !== undefined) this.map.delete(victim);
  }

  snapshot(): { key: string; hits: number }[] {
    return [...this.map].map(([key, e]) => ({ key, hits: e.hits }));
  }
}
