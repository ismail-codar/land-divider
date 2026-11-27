// Binary assets (imported .glb models), persisted in their own IndexedDB database so the lands store
// stays small and is not rewritten with megabytes of model data on every geometry edit.
// Assets are write-once and referenced by id from the land model; when IndexedDB is unavailable they live in memory.
import type { AssetStore } from '../editor/types';

const DB = 'land-divider-assets', STORE = 'assets';

const mem = new Map<string, ArrayBuffer>();
let dbp: Promise<IDBDatabase | null> | null = null;

function db(): Promise<IDBDatabase | null> {
  dbp ??= new Promise((ok) => {
    try {
      const rq = indexedDB.open(DB, 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore(STORE);
      rq.onsuccess = () => ok(rq.result);
      rq.onerror = () => ok(null);
      rq.onblocked = () => ok(null);
    } catch {
      ok(null);
    }
  });
  return dbp;
}

function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  return db().then(
    (d) =>
      d &&
      new Promise<T | undefined>((ok) => {
        try {
          const rq = op(d.transaction(STORE, mode).objectStore(STORE));
          rq.onsuccess = () => ok(rq.result);
          rq.onerror = () => {
            console.error('IndexedDB', rq.error);
            ok(undefined);
          };
        } catch (e) {
          console.error('IndexedDB', e);
          ok(undefined);
        }
      }),
  ) as Promise<T | undefined>;
}

export const assetStore: AssetStore = {
  async put(data) {
    const id = 'glb-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
    // Kept in memory until the write is confirmed, so the model is usable right away either way.
    mem.set(id, data);
    if ((await run('readwrite', (s) => s.put(data, id))) !== undefined) mem.delete(id);
    return id;
  },
  async get(id) {
    return mem.get(id) ?? (await run('readonly', (s) => s.get(id) as IDBRequest<ArrayBuffer | undefined>));
  },
};
