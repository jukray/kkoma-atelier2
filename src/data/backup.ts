// 부모 메뉴의 데이터 백업/복원.
import type { Artwork, Book, Pet, Settings } from '../domain/types';
import type { Repository } from './repository';

export interface Backup {
  app: 'kkoma-atelier';
  version: 1;
  exportedAt: number;
  artworks: (Artwork & { image?: string })[];
  pets: Pet[];
  settings: Settings;
  books?: Book[];
  /** 동화책 목소리 녹음 (키 → data URL) */
  recordings?: Record<string, string>;
}

export async function exportBackup(repo: Repository): Promise<Backup> {
  const artworks: Backup['artworks'] = [];
  for (const a of await repo.listArtworks()) artworks.push({ ...a, image: await repo.getImage(a.id) });
  const books = await repo.listBooks();
  const recordings: Record<string, string> = {};
  for (const b of books) {
    for (let i = -1; i <= b.pages.length; i++) {
      const rec = await repo.getImage(`rec:${b.id}:${i}`);
      if (rec) recordings[`rec:${b.id}:${i}`] = rec;
    }
  }
  return {
    app: 'kkoma-atelier',
    version: 1,
    exportedAt: Date.now(),
    artworks,
    pets: await repo.listPets(),
    settings: await repo.getSettings(),
    books,
    recordings,
  };
}

const isImage = (v: unknown) => typeof v === 'string' && v.startsWith('data:image/');

/** 파일의 내용을 지금 데이터에 합칩니다. 이 기기에서 더 나중에 바뀐 그림과 펫은 그대로 둡니다. */
export async function importBackup(repo: Repository, raw: unknown): Promise<{ artworks: number; pets: number }> {
  const b = raw as Partial<Backup>;
  if (!b || b.app !== 'kkoma-atelier' || b.version !== 1 || !Array.isArray(b.artworks) || !Array.isArray(b.pets)) {
    throw new Error('꼬마 아틀리에 백업 파일이 아니에요.');
  }
  let artworks = 0;
  let pets = 0;
  for (const { image, ...a } of b.artworks) {
    if (!a.id || !Array.isArray(a.lineOps) || !Array.isArray(a.paintOps)) continue;
    const old = await repo.getArtwork(a.id);
    if (old && old.updatedAt > a.updatedAt) continue;
    await repo.saveArtwork({ ...a, thumb: isImage(a.thumb) ? a.thumb : '' });
    if (isImage(image)) await repo.saveImage(a.id, image!);
    artworks++;
  }
  for (const p of b.pets) {
    if (!p.id || !isImage(p.sprite) || !p.face || !p.stats) continue;
    const old = await repo.getPet(p.id);
    if (old && old.lastSeenAt > p.lastSeenAt) continue;
    await repo.savePet(p);
    pets++;
  }
  for (const book of Array.isArray(b.books) ? b.books : []) {
    if (book.id && Array.isArray(book.pages) && isImage(book.hero?.sprite)) await repo.saveBook(book);
  }
  for (const [key, data] of Object.entries(b.recordings ?? {})) {
    if (key.startsWith('rec:') && typeof data === 'string' && data.startsWith('data:audio/')) await repo.saveImage(key, data);
  }
  const s = b.settings;
  if (s) {
    const cur = await repo.getSettings();
    await repo.saveSettings({ ...cur, childName: s.childName || cur.childName, activePetId: s.activePetId ?? cur.activePetId, inventory: [...new Set([...cur.inventory, ...(s.inventory ?? [])])], house: s.house ?? cur.house, friends: [...new Set([...cur.friends, ...(s.friends ?? [])])] });
  }
  return { artworks, pets };
}
