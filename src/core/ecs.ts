export type EntityId = number;

export interface EcsSystem {
  readonly name: string;
  update(dt: number, world: EcsWorld): void;
}

export class EcsWorld {
  private nextId: EntityId = 1;
  private entities = new Set<EntityId>();
  private components = new Map<string, Map<EntityId, unknown>>();
  private systems: EcsSystem[] = [];

  public createEntity(): EntityId {
    const id = this.nextId++;
    this.entities.add(id);
    return id;
  }

  public destroyEntity(id: EntityId): void {
    this.entities.delete(id);
    for (const store of this.components.values()) {
      store.delete(id);
    }
  }

  public hasEntity(id: EntityId): boolean {
    return this.entities.has(id);
  }

  public addComponent<T>(id: EntityId, key: string, component: T): void {
    if (!this.entities.has(id)) {
      throw new Error(`Entity ${id} does not exist`);
    }
    let store = this.components.get(key);
    if (!store) {
      store = new Map();
      this.components.set(key, store);
    }
    store.set(id, component);
  }

  public getComponent<T>(id: EntityId, key: string): T | undefined {
    return this.components.get(key)?.get(id) as T | undefined;
  }

  public query(keys: string[]): EntityId[] {
    if (keys.length === 0) return Array.from(this.entities);
    const firstStore = this.components.get(keys[0]);
    if (!firstStore) return [];
    const results: EntityId[] = [];
    for (const id of firstStore.keys()) {
      let matches = true;
      for (let i = 1; i < keys.length; i++) {
        if (!this.components.get(keys[i])?.has(id)) {
          matches = false;
          break;
        }
      }
      if (matches) results.push(id);
    }
    return results;
  }

  public registerSystem(system: EcsSystem): void {
    this.systems.push(system);
  }

  public update(dt: number): void {
    for (const system of this.systems) {
      system.update(dt, this);
    }
  }

  public get entityCount(): number {
    return this.entities.size;
  }
}
