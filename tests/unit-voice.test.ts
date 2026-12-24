import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import test from 'node:test';
import { WORLDS } from '../src/content/worlds';
import { nameForms, plan, sentences, splitName } from '../src/domain/speechplan';
import { localStoryWriter, THEMES } from '../src/services/storyWriter';
import { stretchSamples } from '../src/services/stretch';

const index = JSON.parse(readFileSync('public/voice/index.json', 'utf8')) as { files: string[]; clips: Record<string, [number, number, number]> };
const has = (k: string) => !!index.clips[k];

test('이름과 조사를 나눈다', () => {
  assert.deepEqual(nameForms('나비'), ['나비는', '나비가', '나비야', '나비랑', '나비와', '나비의', '나비']);
  assert.ok(nameForms('구름').includes('구름이는'));
  const [cut] = splitName('햇살 좋은 아침, 구름이는 기지개를 쭉 켰어요', '구름');
  assert.deepEqual([cut!.before, cut!.form, cut!.after], ['햇살 좋은 아침,', '구름이는', '기지개를 쭉 켰어요']);
  assert.equal(splitName('나비넥타이가 예뻐요', '나비').length, 0);
  assert.deepEqual(sentences('"안녕!" 하고 손을 흔들었어요. "..."'), ['안녕!', '하고 손을 흔들었어요']);
});

test('모든 동화를 녹음된 목소리로 읽을 수 있다', () => {
  const missing = new Set<string>();
  for (const petName of ['나비', '용용', '구름', '별', '쀍똵이']) {
    for (const w of WORLDS) for (const t of THEMES) for (let i = 0; i < 27; i++) for (const seed of [1, 7, 12345, 987654321]) {
      const req = { petName, world: w.id, theme: t.id, picks: [i % 3, ((i / 3) | 0) % 3, (i / 9) | 0], seed: seed + i };
      for (const text of [localStoryWriter.title(req), ...localStoryWriter.write(req).map((p) => p.text)]) if (!plan(text, [petName], has)) missing.add(text);
    }
  }
  assert.deepEqual([...missing], []);
});

test('모르는 이름은 "우리 친구"로 부르고, 직접 지은 제목은 기기 음성에 맡긴다', () => {
  assert.deepEqual(plan('쀍똵이는 기지개를 쭉 켰어요.', ['쀍똵이'], has)!.map((c) => c.key), ['우리 친구는', '기지개를 쭉 켰어요']);
  assert.equal(plan('엄마랑 만든 책', ['쀍똵이'], has), null);
});

test('꾸러미 파일이 목록과 맞는다', () => {
  const size = index.files.map((f) => statSync(`public/voice/${f}`).size);
  for (const [k, [n, at, len]] of Object.entries(index.clips)) assert.ok(len > 300 && at + len <= size[n]!, k);
});

test('빠르기를 바꿔도 길이만 바뀌고 높이는 그대로다', () => {
  const rate = 24000;
  const x = Float32Array.from({ length: rate }, (_, i) => Math.sin((2 * Math.PI * 220 * i) / rate) * 0.5);
  const crossings = (y: Float32Array) => y.reduce((n, v, i) => n + (i > 0 && y[i - 1]! < 0 && v >= 0 ? 1 : 0), 0) / (y.length / rate);
  for (const tempo of [0.7, 1.3]) {
    const y = stretchSamples(x, rate, tempo);
    assert.ok(Math.abs(y.length - rate / tempo) < 5);
    assert.ok(Math.abs(crossings(y) - 220) < 8, `${tempo}: ${crossings(y)}Hz`);
  }
});
