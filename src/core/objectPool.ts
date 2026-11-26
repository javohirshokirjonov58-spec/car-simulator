/**
 * Zero-GC fixed-capacity object pool for particles, debris, and tire track stamps.
 */
export class ObjectPool<T> {
  private readonly items: T[] = [];
  private readonly activeFlags: Uint8Array;
  private activeCount = 0;

  constructor(
    private readonly capacity: number,
    factory: () => T,
    private readonly resetFn: (item: T) => void
  ) {
    this.activeFlags = new Uint8Array(capacity);
    for (let i = 0; i < capacity; i++) {
      this.items.push(factory());
    }
  }

  public acquire(): { index: number; item: T } | null {
    for (let i = 0; i < this.capacity; i++) {
      if (this.activeFlags[i] === 0) {
        this.activeFlags[i] = 1;
        this.activeCount++;
        const item = this.items[i];
        this.resetFn(item);
        return { index: i, item };
      }
    }
    return null;
  }

  public release(index: number): void {
    if (index < 0 || index >= this.capacity) return;
    if (this.activeFlags[index] === 1) {
      this.activeFlags[index] = 0;
      this.activeCount--;
    }
  }

  public forEachActive(callback: (item: T, index: number) => void): void {
    for (let i = 0; i < this.capacity; i++) {
      if (this.activeFlags[i] === 1) {
        callback(this.items[i], i);
      }
    }
  }

  public getActiveCount(): number {
    return this.activeCount;
  }

  public getCapacity(): number {
    return this.capacity;
  }

  public clear(): void {
    this.activeFlags.fill(0);
    this.activeCount = 0;
  }
}
