// 클라우드 동기화. 기기 저장소를 감싸서 바뀐 항목을 모아 올리고, 다른 기기의 변경을 내려받습니다.
// 화면은 지금처럼 Repository만 사용하며, 인터넷이 없어도 동작합니다.
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import type { Book, Settings } from '../domain/types';
import type { KeyValueStore, StoreName } from './repository';

type Kind = StoreName | 'book' | 'settings';
interface Change { kind: Kind; id: string; ts: number; deleted: boolean }
export interface Remote { kind: Kind; id: string; data: any; updated_at: number; deleted: boolean; seq: number }
export type SyncStatus = 'off' | 'saved' | 'saving' | 'offline';

/** 기기마다 따로인 값(이용 시간, 소리 설정)은 올리지 않습니다. */
const SHARED = ['childName', 'inventory', 'house', 'friends', 'recentColors', 'activePetId'] as const;
const shared = (s?: Partial<Settings>) => Object.fromEntries(SHARED.map((k) => [k, s?.[k]]));

export const familyKey = (name: string) => name.normalize('NFC').replace(/\s+/g, '').toLowerCase();

export function syncConfig(): { url: string; key: string } | null {
  const o = (globalThis as any).__sync ?? { url: SUPABASE_URL, key: SUPABASE_ANON_KEY };
  return o.url && o.key ? o : null;
}

export class SyncStore implements KeyValueStore {
  status: SyncStatus = 'saved';
  onStatus = () => {};
  onRemote = () => {};
  private outbox = new Map<string, Change>();
  private cursor = 0;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private running: Promise<boolean> | null = null;
  private lock: Promise<unknown> = Promise.resolve();

  constructor(private local: KeyValueStore, private cfg: { url: string; key: string }, public family = '') {}

  get persistent() { return this.local.persistent; }
  get pending() { return this.outbox.size; }

  async init() {
    const saved = await this.local.get<{ family: string; cursor: number; outbox: Change[] }>('kv', 'sync');
    if (saved) {
      this.family = saved.family;
      this.cursor = saved.cursor;
      for (const c of saved.outbox) this.outbox.set(`${c.kind}/${c.id}`, c);
    }
  }

  private persist() {
    return this.local.put('kv', 'sync', { family: this.family, cursor: this.cursor, outbox: [...this.outbox.values()] });
  }

  private mark(kind: Kind, id: string, deleted = false, ts = Date.now()) {
    this.outbox.set(`${kind}/${id}`, { kind, id, ts, deleted });
  }

  private setStatus(s: SyncStatus) {
    if (s !== this.status) {
      this.status = s;
      this.onStatus();
    }
  }

  private schedule() {
    this.setStatus('saving');
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.sync(), 1500);
  }

  /** 기기 쓰기와 내려받은 내용 반영이 겹치지 않게 차례로 실행합니다. */
  private serial<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.lock.then(fn, fn);
    this.lock = run.catch(() => {});
    return run;
  }

  get<T>(s: StoreName, k: string) { return this.local.get<T>(s, k); }
  all<T>(s: StoreName) { return this.local.all<T>(s); }

  put(s: StoreName, k: string, v: unknown) {
    return this.serial(async () => {
      let changed = true;
      if (s === 'kv' && k === 'settings') {
        const prev = await this.local.get<Settings>('kv', 'settings');
        changed = JSON.stringify(shared(prev)) !== JSON.stringify(shared(v as Settings)) && !!prev;
        if (changed) this.mark('settings', 'main');
      } else if (s === 'kv' && k === 'books') {
        const prev = (await this.local.get<Book[]>('kv', 'books')) ?? [];
        const next = v as Book[];
        for (const b of next) if (!prev.some((p) => p.id === b.id && JSON.stringify(p) === JSON.stringify(b))) this.mark('book', b.id);
        for (const p of prev) if (!next.some((b) => b.id === p.id)) this.mark('book', p.id, true);
      } else if (s !== 'kv') this.mark(s, k);
      else changed = false;
      await this.local.put(s, k, v);
      if (changed) {
        await this.persist();
        this.schedule();
      }
    });
  }

  del(s: StoreName, k: string) {
    return this.serial(async () => {
      if (s !== 'kv') this.mark(s, k, true);
      await this.local.del(s, k);
      await this.persist();
      this.schedule();
    });
  }

  /** 부모 메뉴의 "모두 지우기": 다른 기기에서도 지워지도록 표시합니다. */
  clear(s: StoreName) {
    return this.serial(async () => {
      if (s === 'kv') {
        for (const b of (await this.local.get<Book[]>('kv', 'books')) ?? []) this.mark('book', b.id, true);
        const prev = await this.local.get<Settings>('kv', 'settings');
        await this.local.clear('kv');
        this.mark('settings', 'main', true);
        if (prev) await this.local.put('kv', 'settings', { childName: prev.childName });
      } else {
        for (const k of await this.keys(s)) this.mark(s, k, true);
        await this.local.clear(s);
      }
      await this.persist();
      this.schedule();
    });
  }

  private async keys(s: StoreName): Promise<string[]> {
    if (s !== 'images') return (await this.local.all<{ id: string }>(s)).map((x) => x.id);
    const out = (await this.local.all<{ id: string }>('artworks')).map((a) => a.id);
    for (const b of (await this.local.get<Book[]>('kv', 'books')) ?? [])
      for (let i = -1; i <= b.pages.length; i++) if (await this.local.get('images', `rec:${b.id}:${i}`)) out.push(`rec:${b.id}:${i}`);
    return out;
  }

  private async rpc<T>(fn: string, body: unknown): Promise<T> {
    const res = await fetch(`${this.cfg.url}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { apikey: this.cfg.key, Authorization: `Bearer ${this.cfg.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout?.(20000),
    });
    if (!res.ok) throw new Error(`${fn} ${res.status}`);
    return res.json();
  }

  private async value(c: Change): Promise<unknown> {
    if (c.kind === 'book') return ((await this.local.get<Book[]>('kv', 'books')) ?? []).find((b) => b.id === c.id);
    if (c.kind === 'settings') return shared(await this.local.get<Settings>('kv', 'settings'));
    return this.local.get(c.kind, c.id);
  }

  /** 올리고 내려받습니다. 성공하면 true */
  sync(): Promise<boolean> {
    if (!this.family) return Promise.resolve(false);
    this.running ??= this.run().finally(() => (this.running = null));
    return this.running;
  }

  private async run(): Promise<boolean> {
    try {
      for (const [key, c] of [...this.outbox]) {
        const data = c.deleted ? null : await this.value(c);
        await this.rpc('kk_push', { p_name: this.family, p_items: [{ kind: c.kind, id: c.id, data: data ?? null, updated_at: c.ts, deleted: c.deleted || data === undefined }] });
        if (this.outbox.get(key) === c) this.outbox.delete(key);
        await this.persist();
      }
      for (;;) {
        const rows = await this.rpc<Remote[]>('kk_pull', { p_name: this.family, p_since: this.cursor });
        if (!rows.length) break;
        let applied = false;
        await this.serial(async () => {
          for (const r of rows) {
            if (await this.apply(r)) applied = true;
            this.cursor = Math.max(this.cursor, Number(r.seq));
          }
          await this.persist();
        });
        if (applied) this.onRemote();
      }
      this.setStatus(this.outbox.size ? 'saving' : 'saved');
      if (this.outbox.size) this.schedule();
      return true;
    } catch (e) {
      console.warn('동기화 실패', e);
      this.setStatus('offline');
      return false;
    }
  }

  private async apply(r: Remote): Promise<boolean> {
    const mine = this.outbox.get(`${r.kind}/${r.id}`);
    if (mine && mine.ts > r.updated_at) return false;
    if (r.kind === 'book') {
      const books = (await this.local.get<Book[]>('kv', 'books')) ?? [];
      const old = books.find((b) => b.id === r.id);
      if (r.deleted ? !old : JSON.stringify(old) === JSON.stringify(r.data)) return false;
      const rest = books.filter((b) => b.id !== r.id);
      await this.local.put('kv', 'books', r.deleted ? rest : [r.data as Book, ...rest].sort((a, b) => b.createdAt - a.createdAt));
      return true;
    }
    if (r.kind === 'settings') {
      if (r.deleted) return false;
      const cur = ((await this.local.get<Settings>('kv', 'settings')) ?? {}) as Partial<Settings>;
      const next: any = { ...cur };
      for (const k of SHARED) if (r.data?.[k] !== undefined && r.data[k] !== null) next[k] = r.data[k];
      // 얻은 아이템과 만난 친구는 어느 기기 것도 잃지 않습니다.
      for (const k of ['inventory', 'friends'] as const) next[k] = [...new Set([...(cur[k] ?? []), ...(r.data?.[k] ?? [])])];
      if (JSON.stringify(shared(cur)) === JSON.stringify(shared(next))) return false;
      await this.local.put('kv', 'settings', next);
      return true;
    }
    const old = await this.local.get(r.kind, r.id);
    if (r.deleted) {
      if (old === undefined) return false;
      await this.local.del(r.kind, r.id);
      return true;
    }
    if (JSON.stringify(old) === JSON.stringify(r.data)) return false;
    await this.local.put(r.kind, r.id, r.data);
    return true;
  }

  /** 이 기기를 이름에 연결합니다. 다른 이름이 연결돼 있었다면 먼저 올린 뒤 기기 내용을 비웁니다. */
  async connect(name: string): Promise<boolean> {
    const family = familyKey(name);
    if (!family) return false;
    if (this.family && this.family !== family) {
      if (!(await this.sync())) return false;
      for (const s of ['artworks', 'images', 'pets', 'kv'] as StoreName[]) await this.local.clear(s);
      this.outbox.clear();
    }
    this.cursor = 0;
    this.family = family;
    // 이름을 정하기 전에 이 기기에서 만든 것도 올립니다.
    for (const a of await this.local.all<{ id: string; updatedAt: number }>('artworks')) {
      this.mark('artworks', a.id, false, a.updatedAt);
      if (await this.local.get('images', a.id)) this.mark('images', a.id, false, a.updatedAt);
    }
    for (const p of await this.local.all<{ id: string; lastSeenAt: number }>('pets')) this.mark('pets', p.id, false, p.lastSeenAt);
    for (const b of (await this.local.get<Book[]>('kv', 'books')) ?? []) this.mark('book', b.id, false, b.createdAt);
    const cur = await this.local.get<Settings>('kv', 'settings');
    await this.local.put('kv', 'settings', { ...cur, childName: name.trim() });
    this.mark('settings', 'main', false, 0); // 클라우드에 이미 있으면 그쪽을 따릅니다.
    await this.persist();
    return this.sync();
  }
}
