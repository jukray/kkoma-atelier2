// 동화 만들기. 지금은 문장 틀을 조합하며, 같은 인터페이스로 생성 AI(안전 필터 포함)를 연결할 수 있습니다.
import { worldById, type WorldId } from '../content/worlds';
import type { BookPage } from '../domain/types';

export type ThemeId = 'friend' | 'treasure' | 'night';
export const THEMES: { id: ThemeId; name: string; emoji: string; title: string }[] = [
  { id: 'friend', name: '새 친구', emoji: '🤝', title: '친구를 만난' },
  { id: 'treasure', name: '보물 찾기', emoji: '🎁', title: '보물을 찾는' },
  { id: 'night', name: '잠자기 전', emoji: '🌙', title: '꿈꾸는' },
];

export interface Choice {
  emoji: string;
  label: string;
}

export interface StoryRequest {
  petName: string;
  world: WorldId;
  theme: ThemeId;
  /** 아이가 고른 답 (질문 순서대로 0 또는 1) */
  picks: number[];
}

export interface StoryWriter {
  questions(req: Pick<StoryRequest, 'world' | 'theme'>): { ask: string; choices: [Choice, Choice] }[];
  title(req: StoryRequest): string;
  write(req: StoryRequest): BookPage[];
}

const has = (w: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
};
const subj = (w: string) => w + (has(w) ? '이가' : '가');
const and = (w: string) => w + (has(w) ? '과' : '와');
const obj = (w: string) => w + (has(w) ? '을' : '를');

export const localStoryWriter: StoryWriter = {
  questions({ world }) {
    const w = worldById(world);
    const [a, b] = [w.spots[0]!, w.spots[1]!];
    return [
      { ask: '누구를 만날까요?', choices: [{ emoji: a.friend.emoji, label: a.friend.name }, { emoji: b.friend.emoji, label: b.friend.name }] },
      { ask: '무엇을 하고 놀까요?', choices: [{ emoji: '💃', label: '춤추기' }, { emoji: '🙈', label: '숨바꼭질' }] },
    ];
  },
  title({ petName, world, theme }) {
    const t = THEMES.find((x) => x.id === theme)!;
    return `${petName}의 ${t.title} ${worldById(world).name} 여행`;
  },
  write({ petName, world, theme, picks }) {
    const w = worldById(world);
    const [s0, , s2] = [w.spots[0]!, w.spots[1]!, w.spots[2]!];
    const friend = w.spots[picks[0] === 1 ? 1 : 0]!.friend;
    const dance = picks[1] !== 1;
    const name = subj(petName);
    const page = (text: string, spot: number, mood: BookPage['mood'], props: string[] = [], night = false): BookPage => ({ text, world, spot, mood, props, night });
    const start = page(theme === 'night' ? `달이 뜬 밤, ${name} ${w.name}${has(w.name) ? '으로' : '로'} 꿈 여행을 떠났어요.` : `햇살 좋은 날, ${name} ${w.name}${has(w.name) ? '으로' : '로'} 여행을 떠났어요.`, 0, 'walk', [], theme === 'night');
    const meet = page(`${s0.name}에서 ${obj(friend.name)} 만났어요. "${friend.hello}"`, 0, 'happy', [friend.emoji], theme === 'night');
    const play = page(dance ? `${and(petName)} ${friend.name}, 둘이서 빙글빙글 춤을 췄어요.` : `${and(petName)} ${friend.name}, 둘이서 꼭꼭 숨바꼭질을 했어요.`, 1, 'play', [friend.emoji, dance ? '🎵' : '👀'], theme === 'night');
    const find = theme === 'treasure'
      ? page(`${s2.name}에서 커다란 보물 상자를 찾았어요. 안에는 ${w.treasure.name}${has(w.treasure.name) ? '이' : '가'} 가득!`, 2, 'happy', ['🎁', w.treasure.emoji])
      : theme === 'friend'
        ? page(`${petName}${has(petName) ? '이는' : '는'} 친구에게 반짝이는 ${obj(w.treasure.name)} 선물했어요.`, 2, 'pat', [friend.emoji, w.treasure.emoji])
        : page(`${s2.name} 위로 별이 총총. 친구가 작은 자장가를 불러 줬어요.`, 2, 'pat', [friend.emoji, '⭐'], true);
    const end = theme === 'night'
      ? page(`집에 돌아온 ${petName}${has(petName) ? '이는' : '는'} 이불 속에서 새근새근 잠이 들었어요.`, 0, 'sleep', ['🛏️'], true)
      : page(`즐겁게 논 ${name} 손을 흔들고 집으로 돌아왔어요. 내일 또 만나!`, 0, 'happy', ['🏠', friend.emoji]);
    return [start, meet, play, find, end];
  },
};
