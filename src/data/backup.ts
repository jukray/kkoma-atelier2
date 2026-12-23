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
}

export async function exportBackup(repo: Repository): Promise<Backup> {
  const artworks: Backup['artworks'] = [];
  for (const a of await repo.listArtworks()) artworks.push({ ...a, image: await repo.getImage(a.id) });
  return {
    app: 'kkoma-atelier',
    version: 1,
    exportedAt: Date.now(),
    artworks,
    pets: await repo.listPets(),
    settings: await repo.getSettings(),
    books: await repo.listBooks(),
  };
}

const isImage = (v: unknown) => typeof v === 'string' && v.startsWith('data:image/');

/** 같은 id는 덮어쓰고, 지금 있는 다른 데이터는 남깁니다. */
export async function importBackup(repo: Repository, raw: unknown): Promise<{ artworks: number; pets: number }> {
  const b = raw as Partial<Backup>;
  if (!b || b.app !== 'kkoma-atelier' || b.version !== 1 || !Array.isArray(b.artworks) || !Array.isArray(b.pets)) {
    throw new Error('꼬마 아틀리에 백업 파일이 아니에요.');
  }
  let artworks = 0;
  let pets = 0;
  for (const { image, ...a } of b.artworks) {
    if (!a.id || !Array.isArray(a.lineOps) || !Array.isArray(a.paintOps)) continue;
    await repo.saveArtwork({ ...a, thumb: isImage(a.thumb) ? a.thumb : '' });
    if (isImage(image)) await repo.saveImage(a.id, image!);
    artworks++;
  }
  for (const p of b.pets) {
    if (!p.id || !isImage(p.sprite) || !p.face || !p.stats) continue;
    await repo.savePet(p);
    pets++;
  }
  for (const book of Array.isArray(b.books) ? b.books : []) {
    if (book.id && Array.isArray(book.pages) && isImage(book.hero?.sprite)) await repo.saveBook(book);
  }
  const s = b.settings;
  if (s) {
    const cur = await repo.getSettings();
    await repo.saveSettings({ ...cur, inventory: [...new Set([...cur.inventory, ...(s.inventory ?? [])])], house: s.house ?? cur.house, friends: [...new Set([...cur.friends, ...(s.friends ?? [])])] });
  }
  return { artworks, pets };
}
