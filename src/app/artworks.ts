// 그림(Artwork)을 만들고 저장하는 흐름.
import { INK } from '../content/palettes';
import { TEMPLATES, templateById, type Template } from '../content/templates';
import { INITIAL_CARE, INITIAL_STATS } from '../domain/care';
import { LOGICAL, newId, type Artwork, type DrawMode, type LayerId, type Op, type Pet, type StrokeOp } from '../domain/types';
import type { Repository } from '../data/repository';
import { release } from '../drawing/brushes';
import { DrawingEngine } from '../drawing/engine';
import { ANALYSIS } from '../drawing/regions';
import { localColorAdvisor } from '../services/colorAdvisor';
import { buildFace, stickerRigger } from '../services/petRigger';

export const CANVAS_PX = 1200;
export const EXPORT_PX = 2048;

export function templateLineOps(t: Template): Op[] {
  return t.steps.flatMap((s) => s.strokes).map((pts, i): StrokeOp => ({
    kind: 'stroke', tool: 'marker', color: INK, size: 12, opacity: 1, seed: i + 1, protect: false,
    points: pts.flatMap(([x, y]) => [Math.round(x * 10) / 10, Math.round(y * 10) / 10]),
  }));
}

export function createArtwork(mode: DrawMode, templateId?: string): Artwork {
  const t = templateById(templateId);
  const now = Date.now();
  return {
    id: newId('art'), schemaVersion: 1, name: '', createdAt: now, updatedAt: now,
    source: { mode, templateId }, size: CANVAS_PX,
    lineOps: mode === 'color' && t ? templateLineOps(t) : [],
    paintOps: [], regions: [], usedColors: [], thumb: '', status: 'draft',
  };
}

export function loadEngine(art: Artwork, layer: LayerId, px = CANVAS_PX): DrawingEngine {
  const engine = new DrawingEngine(px, layer);
  engine.bridgeGaps = art.source.mode !== 'color';
  engine.load(art.lineOps, art.paintOps);
  return engine;
}

function usedColors(ops: Op[]): string[] {
  const out = new Set<string>();
  for (const o of ops) {
    if (o.kind === 'stroke' && o.tool !== 'eraser') out.add(o.color);
    else if (o.kind === 'fill') out.add(o.color);
    else if (o.kind === 'autofill') o.fills.forEach((f) => out.add(f.color));
    else if (o.kind === 'clear') out.clear();
  }
  return [...out];
}

/** 현재 캔버스 상태를 Artwork에 반영합니다. */
export function snapshot(art: Artwork, engine: DrawingEngine): Artwork {
  return {
    ...art,
    updatedAt: Date.now(),
    lineOps: [...engine.lineOps],
    paintOps: [...engine.paintOps],
    usedColors: usedColors([...engine.lineOps, ...engine.paintOps]),
    thumb: engine.composite(320).toDataURL('image/jpeg', 0.86),
  };
}

function regionSummaries(engine: DrawingEngine): Artwork['regions'] {
  const k = LOGICAL / ANALYSIS;
  const g = engine.paint.getContext('2d')!;
  return engine.regions().regions.filter((r) => !r.exterior).map((r) => {
    const x = Math.round(r.cx * k);
    const y = Math.round(r.cy * k);
    const d = g.getImageData(Math.round((x * engine.px) / LOGICAL), Math.round((y * engine.px) / LOGICAL), 1, 1).data;
    const color = d[3]! > 20 ? `#${[d[0]!, d[1]!, d[2]!].map((v) => v.toString(16).padStart(2, '0')).join('')}` : null;
    return { x, y, area: r.area / (ANALYSIS * ANALYSIS), color };
  });
}

/** 색칠을 마치고 고화질 원본과 함께 저장합니다. */
export async function finishArtwork(repo: Repository, art: Artwork, engine: DrawingEngine): Promise<Artwork> {
  const done: Artwork = { ...snapshot(art, engine), status: 'done', regions: regionSummaries(engine) };
  const hi = loadEngine(done, 'paint', EXPORT_PX);
  const full = hi.composite(EXPORT_PX);
  const png = full.toDataURL('image/png');
  release(full);
  hi.dispose();
  await repo.saveImage(done.id, png);
  await repo.saveArtwork(done);
  return done;
}

export function newPet(art: Artwork, name: string, sprite: string, face: Pet['face']): Pet {
  const now = Date.now();
  return {
    id: newId('pet'), artworkId: art.id, name, bornAt: now, sprite, face,
    stats: { ...INITIAL_STATS }, care: { ...INITIAL_CARE }, lastSeenAt: now, convertedAt: now,
  };
}

/** 처음 온 가족이 돌보기를 바로 구경할 수 있는 샘플 친구 */
export async function createSamplePet(repo: Repository): Promise<Pet> {
  const picks = ['cat', 'dino', 'rabbit', 'octopus'];
  const pick = picks[(Math.random() * picks.length) | 0];
  const t = TEMPLATES.find((x) => x.id === pick)!;
  const art = createArtwork('color', t.id);
  art.name = `샘플 ${t.name}`;
  const engine = loadEngine(art, 'paint');
  const [natural] = localColorAdvisor.suggest({ category: t.category, templateId: t.id, regions: engine.regions(), isPainted: () => false });
  engine.autoFill(natural!.fills, false);
  const done = await finishArtwork(repo, art, engine);
  const cut = stickerRigger.cutout(engine);
  const width = cut.toLogical([1, 0])[0] - cut.toLogical([0, 0])[0];
  const eyes = t.eyes ?? t.face;
  const face = buildFace(cut.sprite, cut.toSprite(eyes[0]), cut.toSprite(eyes[1]), t.eyeR / width, t.eyes ? 'own' : 'sticker');
  const pet = newPet(done, t.names[1] ?? t.name, cut.sprite.toDataURL('image/png'), face);
  engine.dispose();
  await repo.savePet(pet);
  await repo.saveArtwork({ ...done, petId: pet.id });
  return pet;
}
