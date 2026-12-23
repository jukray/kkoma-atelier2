// 기기 저장. IndexedDB를 쓰고, 안 열리면 localStorage, 둘 다 막힌 환경에서만 메모리에 둡니다.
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

const within = <T>(ms: number, p: Promise<T>) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);

/** 저장에 실패하면 화면에 알립니다. */
const report = (e: unknown): never => {
  window.dispatchEvent(new Event('kk-save-error'));
  throw e;
};

export class IdbStore implements KeyValueStore {
  readonly kind = 'idb';
  readonly persistent = true;
  constructor(private db: IDBDatabase) {}

  private once<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    return new Promise((resolve, reject) => {
      const tx = this.db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result as T);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  }

  /** 아이폰은 앱을 내려 두었다 돌아오면 연결이 끊길 때가 있어, 다시 열고 한 번 더 시도합니다. */
  private async run<T>(store: StoreName, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
    try {
      return await this.once<T>(store, mode, fn);
    } catch {
      try {
        this.db.close();
        this.db = await within(5000, open());
        return await this.once<T>(store, mode, fn);
      } catch (e) {
        return mode === 'readwrite' ? report(e) : Promise.reject(e);
      }
    }
  }

  get<T>(s: StoreName, k: string) { return this.run<T | undefined>(s, 'readonly', (o) => o.get(k)); }
  all<T>(s: StoreName) { return this.run<T[]>(s, 'readonly', (o) => o.getAll()); }
  async put(s: StoreName, k: string, v: unknown) { await this.run(s, 'readwrite', (o) => o.put(v, k)); }
  async del(s: StoreName, k: string) { await this.run(s, 'readwrite', (o) => o.delete(k)); }
  async clear(s: StoreName) { await this.run(s, 'readwrite', (o) => o.clear()); }
}

/** IndexedDB를 쓸 수 없을 때의 예비 저장소. 용량이 작지만 앱을 닫아도 남습니다. */
export class LocalStore implements KeyValueStore {
  readonly kind = 'local';
  readonly persistent = true;
  private prefix = (s: StoreName) => `kk:${s}:`;
  keys(s: StoreName) {
    return Object.keys(localStorage).filter((k) => k.startsWith(this.prefix(s))).map((k) => k.slice(this.prefix(s).length));
  }
  async get<T>(s: StoreName, k: string) {
    const v = localStorage.getItem(this.prefix(s) + k);
    return v === null ? undefined : (JSON.parse(v) as T);
  }
  async all<T>(s: StoreName) { return Promise.all(this.keys(s).map((k) => this.get<T>(s, k))) as Promise<T[]>; }
  async put(s: StoreName, k: string, v: unknown) {
    try {
      localStorage.setItem(this.prefix(s) + k, JSON.stringify(v));
    } catch (e) {
      report(e);
    }
  }
  async del(s: StoreName, k: string) { localStorage.removeItem(this.prefix(s) + k); }
  async clear(s: StoreName) { for (const k of this.keys(s)) await this.del(s, k); }
}

/** 예비 저장소에 남은 것을 IndexedDB로 옮깁니다. */
async function migrate(from: LocalStore, to: KeyValueStore) {
  for (const s of ['artworks', 'images', 'pets', 'kv'] as StoreName[]) {
    for (const k of from.keys(s)) {
      const mine = await from.get<any>(s, k);
      const old = await to.get<any>(s, k);
      if (s === 'kv' && k === 'books' && old) await to.put(s, k, [...old, ...mine.filter((b: any) => !old.some((o: any) => o.id === b.id))]);
      else if (old === undefined) await to.put(s, k, mine);
      await from.del(s, k);
    }
  }
}

function localUsable() {
  try {
    localStorage.setItem('kk-test', '1');
    localStorage.removeItem('kk-test');
    return true;
  } catch {
    return false;
  }
}

export async function createRepository(): Promise<Repository> {
  // 아이폰 Safari는 첫 접속에서 IndexedDB가 응답 없이 멈출 때가 있어, 한 번 더 시도합니다.
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const store = new IdbStore(await within(5000, open()));
      await within(5000, store.get('kv', 'settings')); // 열리기만 하고 읽기가 멈추는 경우도 확인
      if (localUsable()) await migrate(new LocalStore(), store).catch((e) => console.warn(e));
      // 아이의 그림이 브라우저 정리 대상이 되지 않도록 요청합니다.
      navigator.storage?.persist?.().catch(() => {});
      return new Repository(store);
    } catch (e) {
      console.warn('저장소를 열지 못했어요', e);
    }
  }
  return new Repository(localUsable() ? new LocalStore() : new MemoryStore());
}
