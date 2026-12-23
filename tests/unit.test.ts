import assert from 'node:assert/strict';
import { test } from 'node:test';
import { TEMPLATES, CATEGORIES } from '../src/content/templates';
import { MemoryStore, Repository } from '../src/data/repository';
import { exportBackup, importBackup } from '../src/data/backup';
import { FLOOR, INITIAL_STATS, applyCare, restWhileAway } from '../src/domain/care';
import { findGapBridges, labelAt, labelRegions } from '../src/drawing/regions';
import { rasterize } from './raster';

test('자리를 비워도 어떤 수치도 나빠지지 않는다', () => {
  const tired = { full: 40, clean: 45, happy: 50, energy: 40 };
  for (const hours of [0, 1, 24, 24 * 365]) {
    const after = restWhileAway(tired, hours * 3_600_000);
    for (const k of Object.keys(tired) as (keyof typeof tired)[]) assert.ok(after[k] >= tired[k], `${k} ${hours}h`);
  }
});

test('아무리 놀아도 수치는 바닥 아래로 내려가지 않는다', () => {
  let s = INITIAL_STATS;
  for (let i = 0; i < 100; i++) s = applyCare(s, 'play');
  assert.ok(Object.values(s).every((v) => v >= FLOOR && v <= 100));
});

test('작은 틈이 있는 동그라미도 안쪽 영역이 된다', () => {
  // 끝이 13도(약 47) 벌어진 원
  const pts: [number, number][] = Array.from({ length: 80 }, (_, i) => {
    const a = (i / 80) * Math.PI * 2 * 0.975;
    return [500 + 200 * Math.cos(a), 500 + 200 * Math.sin(a)];
  });
  const inside = (strokes: [number, number][][]) => {
    const map = labelRegions(rasterize(strokes, 600, 12), 600, 600);
    return !map.regions[labelAt(map, 300, 300) - 1]!.exterior;
  };
  assert.equal(inside([pts]), false, '틈이 있으면 바깥과 이어진다');
  const bridges = findGapBridges([pts.flat()], 55);
  assert.ok(bridges.length > 0);
  assert.equal(inside([pts, ...bridges.map(([a, b, c, d]) => [[a, b], [c, d]] as [number, number][])]), true);
});

test('모든 도안의 자동 배색 위치는 닫힌 영역 안에 있다', () => {
  assert.ok(TEMPLATES.length >= 20);
  for (const c of CATEGORIES) assert.ok(TEMPLATES.some((t) => t.category === c.id), c.name);
  for (const t of TEMPLATES) {
    const map = labelRegions(rasterize(t.steps.flatMap((s) => s.strokes), 600, 12), 600, 600);
    for (const [x, y] of t.fills) {
      assert.equal(map.regions[labelAt(map, x * 0.6, y * 0.6) - 1]!.exterior, false, `${t.id} (${x}, ${y})`);
    }
  }
});

test('백업을 내보내고 다시 가져올 수 있다', async () => {
  const a = new Repository(new MemoryStore());
  await a.saveArtwork({ id: 'a1', schemaVersion: 1, name: '용용이', createdAt: 1, updatedAt: 1, source: { mode: 'free' }, size: 1200, lineOps: [], paintOps: [], regions: [], usedColors: [], thumb: 'data:image/jpeg;base64,AA', status: 'done' });
  await a.saveImage('a1', 'data:image/png;base64,AA');
  const json = JSON.parse(JSON.stringify(await exportBackup(a)));
  const b = new Repository(new MemoryStore());
  assert.deepEqual(await importBackup(b, json), { artworks: 1, pets: 0 });
  assert.equal((await b.getArtwork('a1'))?.name, '용용이');
  assert.equal(await b.getImage('a1'), 'data:image/png;base64,AA');
  await assert.rejects(importBackup(b, { hello: 1 }));
});
