import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ITEMS, nextReward } from '../src/content/items';
import { WORLDS } from '../src/content/worlds';
import { growth } from '../src/domain/growth';
import { INITIAL_CARE } from '../src/domain/care';
import { localStoryWriter, THEMES } from '../src/services/storyWriter';
import type { Pet } from '../src/domain/types';

test('성장은 함께 한 놀이로만 올라간다', () => {
  const pet = { care: { ...INITIAL_CARE }, bornAt: 0 } as Pet;
  assert.equal(growth(pet).name, '아기');
  assert.equal(growth({ ...pet, care: { ...INITIAL_CARE, feed: 8 } }).name, '어린이');
  assert.equal(growth({ ...pet, care: { ...INITIAL_CARE, feed: 20 }, adventures: 7 }).name, '어른');
});

test('보상은 중복되지 않고 모든 물건을 모을 수 있다', () => {
  const owned: string[] = [];
  for (let i = 0; i < 100; i++) {
    const id = nextReward(owned, WORLDS[0]!.rewards);
    if (!id) break;
    assert.ok(!owned.includes(id));
    owned.push(id);
  }
  assert.equal(nextReward(owned, WORLDS[0]!.rewards), undefined);
  for (const w of WORLDS) for (const r of w.rewards) assert.ok(ITEMS.some((i) => i.id === r), r);
});

test('모든 조합의 동화가 5쪽으로 만들어진다', () => {
  for (const w of WORLDS)
    for (const t of THEMES)
      for (const picks of [[0, 0, 0], [1, 2, 1], [2, 1, 2]]) {
        const pages = localStoryWriter.write({ petName: '용용', world: w.id, theme: t.id, picks });
        assert.equal(pages.length, 8);
        for (const p of pages) assert.ok(p.text && !/undefined/.test(p.text), p.text);
      }
});
