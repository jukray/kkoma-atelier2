// 저장소 인터페이스. 화면은 이 인터페이스만 사용합니다.
// Supabase를 연결할 때는 같은 인터페이스를 구현해 createRepository에서 바꿉니다.
import { DEFAULT_SETTINGS, type Artwork, type Book, type Pet, type Settings, type Usage } from '../domain/types';

export type StoreName = 'artworks' | 'images' | 'pets' | 'kv';

export interface KeyValueStore {
  readonly kind?: 'idb' | 'local';
  readonly persistent: boolean;
  get<T>(store: StoreName, key: string): Promise<T | undefined>;
  all<T>(store: StoreName): Promise<T[]>;
  put(store: StoreName, key: string, value: unknown): Promise<void>;
  del(store: StoreName, key: string): Promise<void>;
  clear(store: StoreName): Promise<void>;
}

export class MemoryStore implements KeyValueStore {
  readonly persistent = false;
  private data = new Map<string, Map<string, unknown>>();
  private bucket(s: StoreName) {
    let b = this.data.get(s);
    if (!b) this.data.set(s, (b = new Map()));
    return b;
  }
  async get<T>(s: StoreName, k: string) { return this.bucket(s).get(k) as T | undefined; }
  async all<T>(s: StoreName) { return [...this.bucket(s).values()] as T[]; }
  async put(s: StoreName, k: string, v: unknown) { this.bucket(s).set(k, typeof structuredClone === 'function' ? structuredClone(v) : v); }
  async del(s: StoreName, k: string) { this.bucket(s).delete(k); }
  async clear(s: StoreName) { this.bucket(s).clear(); }
}

export class Repository {
  constructor(private kv: KeyValueStore) {}

  get persistent() { return this.kv.persistent; }
  get storage() { return this.kv.kind ?? 'memory'; }

  async listArtworks(): Promise<Artwork[]> {
    return (await this.kv.all<Artwork>('artworks')).sort((a, b) => b.updatedAt - a.updatedAt);
  }
  getArtwork(id: string) { return this.kv.get<Artwork>('artworks', id); }
  saveArtwork(a: Artwork) { return this.kv.put('artworks', a.id, a); }
  /** 고화질 원본 이미지는 목록이 가벼워지도록 따로 보관합니다. */
  getImage(artworkId: string) { return this.kv.get<string>('images', artworkId); }
  deleteImage(key: string) { return this.kv.del('images', key); }
  saveImage(artworkId: string, dataUrl: string) { return this.kv.put('images', artworkId, dataUrl); }

  async deleteArtwork(id: string) {
    await this.kv.del('artworks', id);
    await this.kv.del('images', id);
  }

  async listPets(): Promise<Pet[]> {
    return (await this.kv.all<Pet>('pets')).sort((a, b) => b.bornAt - a.bornAt);
  }
  getPet(id: string) { return this.kv.get<Pet>('pets', id); }
  savePet(p: Pet) { return this.kv.put('pets', p.id, p); }

  async deletePet(id: string) {
    const pet = await this.getPet(id);
    await this.kv.del('pets', id);
    if (pet) {
      const art = await this.getArtwork(pet.artworkId);
      if (art?.petId === id) await this.saveArtwork({ ...art, petId: undefined });
    }
  }

  async listBooks(): Promise<Book[]> {
    return (await this.kv.get<Book[]>('kv', 'books')) ?? [];
  }
  async saveBook(b: Book) {
    await this.kv.put('kv', 'books', [b, ...(await this.listBooks()).filter((x) => x.id !== b.id)]);
  }
  async deleteBook(id: string) {
    const book = (await this.listBooks()).find((b) => b.id === id);
    for (let i = -1; book && i <= book.pages.length; i++) if (await this.getImage(`rec:${id}:${i}`)) await this.deleteImage(`rec:${id}:${i}`);
    await this.kv.put('kv', 'books', (await this.listBooks()).filter((x) => x.id !== id));
  }

  async getSettings(): Promise<Settings> {
    return { ...DEFAULT_SETTINGS, ...(await this.kv.get<Settings>('kv', 'settings')) };
  }
  /** 예전 버전은 이용 시간을 설정 안에 두었습니다. */
  async getUsage(): Promise<Usage> {
    return (await this.kv.get<Usage>('kv', 'usage')) ?? (await this.kv.get<{ usage?: Usage }>('kv', 'settings'))?.usage ?? { date: '', seconds: 0 };
  }
  saveUsage(u: Usage) { return this.kv.put('kv', 'usage', u); }
  saveSettings(s: Settings) { return this.kv.put('kv', 'settings', s); }

  async clearAll() {
    // images를 먼저 지워야 동기화 저장소가 어떤 원본이 있는지 알 수 있습니다.
    for (const s of ['images', 'artworks', 'pets', 'kv'] as StoreName[]) await this.kv.clear(s);
  }
}
