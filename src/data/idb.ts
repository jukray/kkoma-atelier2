// IndexedDB 구현. 사용할 수 없는 환경(일부 비공개 모드 등)에서는 메모리 저장소로 대신합니다.
import { MemoryStore, Repository, type KeyValueStore, type StoreName } from './repository';

const DB_NAME = 'kkoma-atelier';
const STORES: StoreName[] = ['artworks', 'images', 'pets', 'kv'];

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
}

class IdbStore implements KeyValueStore {
  readonly persistent = true;
  constructor(private db: IDBDatabase) {}

  private run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  get<T>(s: StoreName, k: string) { return this.run<T | undefined>(s, 'readonly', (o) => o.get(k)); }
  all<T>(s: StoreName) { return this.run<T[]>(s, 'readonly', (o) => o.getAll()); }
  async put(s: StoreName, k: string, v: unknown) { await this.run(s, 'readwrite', (o) => o.put(v, k)); }
  async del(s: StoreName, k: string) { await this.run(s, 'readwrite', (o) => o.delete(k)); }
  async clear(s: StoreName) { await this.run(s, 'readwrite', (o) => o.clear()); }
}

export async function createRepository(): Promise<Repository> {
  try {
    const db = await Promise.race([
      open(),
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), 4000)),
    ]);
    // 아이의 그림이 브라우저 정리 대상이 되지 않도록 요청합니다.
    navigator.storage?.persist?.().catch(() => {});
    return new Repository(new IdbStore(db));
  } catch {
    return new Repository(new MemoryStore());
  }
}
