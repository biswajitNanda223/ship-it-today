export class CoalescingLoader<V> {
  private inflight = new Map<string, Promise<V | undefined>>();

  constructor(private load: (key: string) => Promise<V | undefined>) {}

  get(key: string): Promise<V | undefined> {
    const running = this.inflight.get(key);
    if (running) return running; // join the call that is already in flight

    const call = this.load(key).finally(() => this.inflight.delete(key));
    this.inflight.set(key, call);
    return call;
  }
}
