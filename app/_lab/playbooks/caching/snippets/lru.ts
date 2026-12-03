export class LruCache<V> {
  private map = new Map<string, V>(); // a Map remembers insertion order

  constructor(private capacity: number) {}

  get(key: string): V | undefined {
    const value = this.map.get(key);
    if (value === undefined) return undefined;
    this.map.delete(key);
    this.map.set(key, value); // move to the "most recently used" end
    return value;
  }

  set(key: string, value: V): void {
    this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.capacity) {
      const oldest = this.map.keys().next().value as string; // first key = least recently used
      this.map.delete(oldest);
    }
  }

  /** Keys from least to most recently used (used by the visualiser). */
  snapshot(): string[] {
    return [...this.map.keys()];
  }
}
