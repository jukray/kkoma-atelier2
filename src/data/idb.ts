// IndexedDB 구현. 사용할 수 없는 환경(일부 비공개 모드 등)에서는 메모리 저장소로 대신합니다.
import { syncConfig, SyncStore } from './sync';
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

const within = <T>(ms: number, p: Promise<T>) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

async function localStore(): Promise<KeyValueStore> {
  // 아이폰 Safari는 첫 접속에서 IndexedDB가 응답 없이 멈출 때가 있어, 한 번 더 시도합니다.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const store = new IdbStore(await within(3000, open()));
      await within(3000, store.get('kv', 'settings')); // 열리기만 하고 읽기가 멈추는 경우도 확인
      // 아이의 그림이 브라우저 정리 대상이 되지 않도록 요청합니다.
      navigator.storage?.persist?.().catch(() => {});
      return store;
    } catch (e) {
      console.warn('저장소를 열지 못했어요', e);
    }
  }
  return new MemoryStore();
}

export async function createRepository(): Promise<{ repo: Repository; sync: SyncStore | null }> {
  const local = await localStore();
  const cfg = syncConfig();
  if (!cfg) return { repo: new Repository(local), sync: null };
  const sync = new SyncStore(local, cfg);
  await sync.init();
  return { repo: new Repository(sync), sync };
}
