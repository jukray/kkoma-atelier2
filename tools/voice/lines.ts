// 앱이 말하는 모든 문장을 모아 녹음할 조각 목록을 만듭니다: tsx tools/voice/lines.ts > tools/voice/lines.json
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { DRINKS, FOOD_GROUPS } from '../../src/content/foods';
import { ITEMS, SLOTS } from '../../src/content/items';
import { CATEGORIES, TEMPLATES } from '../../src/content/templates';
import { WANTS, WORLDS } from '../../src/content/worlds';
import { STAGES } from '../../src/domain/growth';
import { clean, FALLBACK_NAME, nameForms, sentences, splitName } from '../../src/domain/speechplan';
import { ideas } from '../../src/domain/suggest';
import { josa } from '../../src/components/ui';
import type { Pet } from '../../src/domain/types';
import { GAMES_HELP } from './static';
import { localStoryWriter as writer, THEMES } from '../../src/services/storyWriter';
import { localStoryWriter as oldWriter, THEMES as OLD_THEMES } from './legacy-story';

const NAMES = [...new Set([
  ...TEMPLATES.flatMap((t) => [t.name, ...t.names]), '나의 첫 번째 그림', '용용이', '바다 친구', '무지개', '내 그림', '친구', FALLBACK_NAME,
  ...'콩이 초코 보리 뽀삐 구름이 구름 별이 몽이 토토 코코 두부 호두 망고 딸기 사랑이 행복이 하늘이 바다 햇님이 달님이 루루 라라 모모 미미 나나 뚜뚜 뽀뽀 쿠키 푸푸 뭉치 까미 하양이 노랑이 분홍이 파랑이 초록이 빨강이 멍멍이 냥냥이 토순이 토깽이 곰돌이 공룡이 티라노 뿡뿡이 방울이 복실이 꼬미 솜이 밤이 단추 젤리 푸딩 사탕이 공주 왕자 로봇이 물방울 반짝이 통통이 꿀꿀이 꼬꼬 야옹이 나비'.split(' '),
])];

const packs = new Map<string, string>(); // 조각 → 꾸러미
const add = (pack: string, key: string) => key && !packs.has(key) && packs.set(key, pack);
const whole = (pack: string, text: string) => sentences(text).forEach((s) => add(pack, s));
/** 펫 이름이 들어가는 글: 이름을 뺀 조각만 모읍니다. */
const templates = new Map<string, [string, string]>(); // 받침 없는 문장 → [꾸러미, 받침 있는 문장]
const named = (pack: string, make: (name: string) => string) => {
  const [open, closed] = [sentences(make('ㅁ가')), sentences(make('ㅁ각'))];
  open.forEach((s, i) => s.includes('ㅁ가') && templates.set(s, [pack, closed[i]!]));
  for (const s of sentences(make('ㅁ가')).concat(sentences(make('ㅁ각')))) {
    const cut = splitName(s, 'ㅁ가')[0] ?? splitName(s, 'ㅁ각')[0];
    if (!cut) {
      add(pack, s);
      continue;
    }
    if (/[가-힣]/.test(cut.before)) add(pack, `${cut.before}…`);
    if (/[가-힣]/.test(cut.after)) add(pack, cut.after);
  }
};

// 1. 화면 코드에 그대로 적힌 말
const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
for (const f of walk('src').filter((f) => /screens|games|App/.test(f) && !/ParentScreen/.test(f))) {
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (!/say\(|talk\(|speak|finish\(|const ask|const lines|say:|help:|SIZE_NAMES =|ROOMS|name: '|const text|instruction =/.test(line)) continue;
    for (const [, a, b] of line.matchAll(/'([^'\n]*[가-힣][^'\n]*)'|"([^"\n]*[가-힣][^"\n]*)"/g)) {
      const t = a ?? b!;
      if (!/[{}<>`]/.test(t)) whole('core', t);
    }
  }
}
GAMES_HELP.forEach((t) => whole('core', t));

// 2. 내용 데이터에서 만들어지는 말
for (const g of FOOD_GROUPS) {
  whole('core', g.name);
  for (const f of g.foods) whole('core', `우와! 내가 제일 좋아하는 ${f.name}!`), whole('core', `냠냠! ${f.name} 맛있다!`);
}
for (const d of DRINKS) whole('core', `꿀꺽꿀꺽, ${d.name} 시원해!`);
for (const s of STAGES) whole('core', `우와! ${josa(s.name, '이가')} 되었어요!`);
for (const s of SLOTS) whole('core', s.name);
for (const i of ITEMS) {
  whole('core', `${i.name}, 찾았다!`);
  whole('core', i.kind === 'furniture' ? `${i.name}. 손가락으로 옮겨 보세요` : `${i.name}, 잘 어울려!`);
}
for (const c of CATEGORIES) whole('core', c.name);
for (const t of TEMPLATES) whole('core', t.name), t.steps.forEach((s) => whole('core', s.text));
for (const t of THEMES) whole('core', t.name);
const pet = { id: 'p', name: 'ㅁ가', care: { wash: 0 } } as unknown as Pet;
for (const hour of [12, 21]) for (const books of [0, 1]) ideas({ pet, artworks: 0, books, friends: [], hour }).forEach((i) => whole('core', i.text));
for (const n of ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열']) whole('core', n), whole('core', `맞았어, ${n}!`);
const J = (n: string, a: string, b: string) => n + (n === 'ㅁ각' ? a : b);
for (const f of [
  (n: string) => `${J(n, '이', '가')} 놀러 왔어요`, (n: string) => `${J(n, '이', '가')} 반가워해요`, (n: string) => `${J(n, '이', '가')} 왔어요`,
  (n: string) => `짜잔! ${J(n, '이', '가')} 태어났어요. 이름을 불러 줄까요?`, (n: string) => `${n}랑 무엇을 할까요?`, (n: string) => `안녕! 나는 ${J(n, '이야', '야')}`,
]) named('core', f);

// 3. 모험
const has = (w: string) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 !== 0;
for (const [, label] of WANTS) {
  whole('core', `${label} 좀 가져다줄래?`);
  whole('core', `그건 ${label}${has(label) ? '이야' : '야'}. ${label}${has(label) ? '을' : '를'} 찾아 줘`);
}
for (const w of WORLDS) {
  whole('core', w.name);
  whole(w.id, `${w.treasure.name} 찾았다!`);
  for (const s of w.spots) whole(w.id, s.intro), whole(w.id, s.friend.hello), whole(w.id, s.friend.name), s.things.forEach((t) => whole(w.id, t.say));
}

// 4. 동화책
for (const w of WORLDS) for (const t of THEMES) {
  for (const q of writer.questions({ world: w.id, theme: t.id })) whole('core', q.ask), q.choices.forEach((c) => whole(w.id, c.label));
  named(w.id, (petName) => writer.title({ petName, world: w.id, theme: t.id, picks: [0, 0, 0] }));
  for (let i = 0; i < 27; i++) {
    const picks = [i % 3, ((i / 3) | 0) % 3, (i / 9) | 0];
    for (let seed = 1; seed <= 24; seed++) {
      const pages = ['ㅁ가', 'ㅁ각'].map((petName) => writer.write({ petName, world: w.id, theme: t.id, picks, seed }));
      pages[0]!.forEach((p, n) => named(w.id, (x) => pages[x === 'ㅁ가' ? 0 : 1]![n]!.text));
    }
  }
}
for (const w of WORLDS.slice(0, 3)) for (const t of OLD_THEMES) for (const picks of [[0, 0], [0, 1], [1, 0], [1, 1]]) {
  const pages = ['ㅁ가', 'ㅁ각'].map((petName) => oldWriter.write({ petName, world: w.id, theme: t.id, picks }));
  pages[0]!.forEach((p, n) => named(w.id, (x) => pages[x === 'ㅁ가' ? 0 : 1]![n]!.text));
}

// 5. 이름
const names: [string, string][] = NAMES.flatMap((n) => nameForms(clean(n)).map((f): [string, string] => [f, `name:${n}`]));
for (const [f, p] of names) if (!packs.has(f)) packs.set(f, p);
// 자주 쓰는 "우리 친구"는 늘 함께 받습니다.
const list = [...packs].filter(([k]) => !k.includes('ㅁ') && !/^(이야|야|을|를|이가|아야)$/.test(k)).map(([key, pack]) => ({ key, pack: pack === `name:${FALLBACK_NAME}` ? 'core' : pack, name: pack.startsWith('name:') }));
process.stdout.write(JSON.stringify({ clips: list, templates: [...templates].map(([open, [, closed]]) => ({ open, closed })) }));
