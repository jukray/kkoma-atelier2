import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import test from 'node:test';
import { trackFor } from '../src/app/soundtrack';
import { WORLDS } from '../src/content/worlds';
import { MemoryStore, Repository } from '../src/data/repository';
import { partOfDay, seasonOf } from '../src/domain/ambience';
import { INITIAL_CARE, INITIAL_STATS } from '../src/domain/care';
import { levelOf, nextLevel, RULES } from '../src/domain/difficulty';
import { ideas, suggest } from '../src/domain/suggest';
import type { Pet } from '../src/domain/types';

test('계층 규칙: 아래층은 위층을 모른다', () => {
  // 폴더마다 가져와도 되는 곳
  const allowed: Record<string, string[]> = {
    content: ['content', 'domain'],
    domain: ['domain', 'content'],
    drawing: ['drawing', 'domain'],
    core: ['core'],
    data: ['data', 'domain'],
    services: ['services', 'domain', 'content', 'drawing', 'data'],
    components: ['components', 'core', 'domain', 'content', 'drawing', 'services'],
    games: ['games', 'components', 'core', 'domain', 'content', 'services'],
  };
  const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
  const bad: string[] = [];
  for (const file of walk('src')) {
    const from = relative('src', file).split('/')[0]!;
    if (!allowed[from]) continue;
    for (const [, spec] of readFileSync(file, 'utf8').matchAll(/from '(\.[^']+)'/g)) {
      const to = relative('src', resolve(dirname(file), spec!)).split('/')[0]!;
      if (!allowed[from]!.includes(to)) bad.push(`${file} → ${spec}`);
    }
  }
  assert.deepEqual(bad, []);
});

test('난이도: 잘하면 오르고 헤매면 내려가며 범위를 벗어나지 않는다', () => {
  assert.equal(levelOf({}, 'melody'), 0);
  assert.equal(nextLevel(1, 0), 2);
  assert.equal(nextLevel(3, 0), 3);
  assert.equal(nextLevel(1, 2), 1);
  assert.equal(nextLevel(1, 5), 0);
  assert.equal(nextLevel(0, 9), 0);
  for (const rule of Object.values(RULES)) for (const list of Object.values(rule)) assert.equal(list.length, 4);
});

const pet = { id: 'p', name: '용용', care: INITIAL_CARE, stats: INITIAL_STATS } as Pet;

test('제안: 언제나 하나는 있고, 간 곳은 빼고, 탓하는 말이 없다', () => {
  const everyone = WORLDS.flatMap((w) => w.spots.map((s) => s.friend.name));
  const s = { pet, artworks: 1, books: 0, friends: [], hour: 14 };
  assert.equal(ideas(s).filter((i) => i.to === 'world').length, WORLDS.length);
  assert.equal(ideas({ ...s, friends: everyone }).filter((i) => i.to === 'world').length, 0);
  assert.ok(suggest({ ...s, friends: everyone, artworks: 99, books: 9 }, 7).text);
  assert.ok(ideas({ ...s, hour: 21 }).some((i) => i.emoji === '💤'));
  for (const h of [9, 21]) for (const i of ideas({ ...s, hour: h })) assert.doesNotMatch(i.text, /왜|안 왔|배고|외로|슬|심심/);
});

test('시간·계절·음악', () => {
  assert.deepEqual([5, 7, 12, 18, 20].map(partOfDay), ['night', 'morning', 'day', 'evening', 'night']);
  assert.deepEqual([1, 4, 7, 10, 12].map(seasonOf), ['winter', 'spring', 'summer', 'autumn', 'winter']);
  assert.equal(trackFor({ name: 'home' }, 12), 'home');
  assert.equal(trackFor({ name: 'home' }, 21), 'night');
  assert.equal(trackFor({ name: 'world', world: 'snow', petId: 'p' }), 'snow');
});

test('이용 시간: 예전 버전의 기록을 이어받는다', async () => {
  const kv = new MemoryStore();
  await kv.put('kv', 'settings', { childName: '콩이', usage: { date: '2026-12-23', seconds: 300 } });
  const repo = new Repository(kv);
  assert.equal((await repo.getUsage()).seconds, 300);
  const s = await repo.getSettings();
  assert.equal(s.childName, '콩이');
  assert.equal(s.music, true);
  await repo.saveUsage({ date: '2026-12-23', seconds: 360 });
  assert.equal((await repo.getUsage()).seconds, 360);
});
