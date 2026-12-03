import type { User } from "./types";

type RowUpdated = { key: string; version: number };

export class EventBus {
  private handlers: Array<(event: RowUpdated) => void> = [];
  on(handler: (event: RowUpdated) => void): void {
    this.handlers.push(handler);
  }
  emit(event: RowUpdated): void {
    this.handlers.forEach((h) => h(event));
  }
}

export class InvalidatingCache {
  private entries = new Map<string, { value: User; version: number }>();
  private latest = new Map<string, number>(); // newest version we have heard about

  constructor(bus: EventBus) {
    bus.on(({ key, version }) => {
      this.latest.set(key, Math.max(version, this.latest.get(key) ?? 0));
      const entry = this.entries.get(key);
      if (entry && entry.version < version) this.entries.delete(key); // purge on change
    });
  }

  get(key: string): User | undefined {
    return this.entries.get(key)?.value;
  }

  /** Refuse values older than what an event already told us about (a slow read can arrive late). */
  set(key: string, value: User, version: number): void {
    if (version < (this.latest.get(key) ?? 0)) return;
    this.entries.set(key, { value, version });
  }
}
