// 동화 만들기. 여러 문장 틀을 섞어 책마다 다르게 만듭니다. 같은 인터페이스로 생성 AI(안전 필터 포함)를 연결할 수 있습니다.
import { worldById, type WorldId } from '../content/worlds';
import type { BookPage } from '../domain/types';

export type ThemeId = 'friend' | 'treasure' | 'night' | 'birthday' | 'help' | 'cook' | 'rain' | 'brave';
export const THEMES: { id: ThemeId; name: string; emoji: string; title: string }[] = [
  { id: 'friend', name: '새 친구', emoji: '🤝', title: '친구를 만난' },
  { id: 'treasure', name: '보물 찾기', emoji: '🎁', title: '보물을 찾는' },
  { id: 'night', name: '잠자기 전', emoji: '🌙', title: '꿈꾸는' },
  { id: 'birthday', name: '생일잔치', emoji: '🎂', title: '생일을 맞은' },
  { id: 'help', name: '도와주기', emoji: '🩹', title: '친구를 도운' },
  { id: 'cook', name: '맛있는 요리', emoji: '🍳', title: '요리를 하는' },
  { id: 'rain', name: '비 오는 날', emoji: '☔', title: '비를 만난' },
  { id: 'brave', name: '용기 내기', emoji: '🦁', title: '용감해진' },
];

export interface Choice {
  emoji: string;
  label: string;
}

export interface StoryRequest {
  petName: string;
  world: WorldId;
  theme: ThemeId;
  /** 아이가 고른 답 (질문 순서대로) */
  picks: number[];
  /** 같은 선택이라도 문장이 달라지게 하는 값 */
  seed?: number;
}

export interface StoryWriter {
  questions(req: Pick<StoryRequest, 'world' | 'theme'>): { ask: string; choices: Choice[] }[];
  title(req: StoryRequest): string;
  write(req: StoryRequest): BookPage[];
}

const has = (w: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return c >= 0 && c <= 11171 && c % 28 !== 0;
};
/** 물건·장소 이름에 붙이는 이/가 */
const iga = (w: string) => w + (has(w) ? '이' : '가');
const top = (w: string) => w + (has(w) ? '이는' : '는');
const and = (w: string) => w + (has(w) ? '과' : '와');
const obj = (w: string) => w + (has(w) ? '을' : '를');
/** 으로/로: ㄹ 받침은 '로' */
const to = (w: string) => {
  const c = w.charCodeAt(w.length - 1) - 0xac00;
  return w + (c >= 0 && c <= 11171 && c % 28 !== 0 && c % 28 !== 8 ? '으로' : '로');
};

const PLAYS = [
  { emoji: '💃', label: '춤추기', text: '빙글빙글 춤을 췄어요', prop: '🎵' },
  { emoji: '🙈', label: '숨바꼭질', text: '꼭꼭 숨바꼭질을 했어요', prop: '👀' },
  { emoji: '🎤', label: '노래하기', text: '목청껏 노래를 불렀어요', prop: '🎶' },
];
const PACKS = [
  { emoji: '🍪', label: '쿠키', text: '바삭한 쿠키' },
  { emoji: '🔦', label: '손전등', text: '반짝 손전등' },
  { emoji: '🧸', label: '곰 인형', text: '포근한 곰 인형' },
];

export const localStoryWriter: StoryWriter = {
  questions({ world }) {
    const w = worldById(world);
    return [
      { ask: '가방에 무엇을 챙길까요?', choices: PACKS.map(({ emoji, label }) => ({ emoji, label })) },
      { ask: '누구를 만날까요?', choices: w.spots.map((s) => ({ emoji: s.friend.emoji, label: s.friend.name })) },
      { ask: '무엇을 하고 놀까요?', choices: PLAYS.map(({ emoji, label }) => ({ emoji, label })) },
    ];
  },
  title({ petName, world, theme }) {
    const t = THEMES.find((x) => x.id === theme)!;
    return `${petName}의 ${t.title} ${worldById(world).name} 여행`;
  },
  write({ petName, world, theme, picks, seed = 1 }) {
    const w = worldById(world);
    let state = seed >>> 0 || 1;
    const any = <T,>(list: T[]): T => {
      state = (Math.imul(state, 48271) >>> 0) % 2147483647 || 1;
      return list[state % list.length]!;
    };
    const pack = PACKS[picks[0] ?? 0] ?? PACKS[0]!;
    const mi = Math.min(w.spots.length - 1, picks[1] ?? 0);
    const meetAt = w.spots[mi]!;
    const friend = meetAt.friend;
    const play = PLAYS[picks[2] ?? 0] ?? PLAYS[0]!;
    const [b, c] = [0, 1, 2].filter((i) => i !== mi) as [number, number];
    const night = theme === 'night';
    const P = petName;
    const page = (text: string, spot: number, mood: BookPage['mood'], props: string[] = [], dark = night): BookPage => ({ text, world, spot, mood, props, night: dark });
    const thing = any(w.spots[b]!.things);
    const tr = w.treasure;

    const start = page(any(night
      ? [`달님이 뜬 밤, ${top(P)} 살금살금 꿈 여행을 시작했어요.`, `별이 반짝이는 밤이었어요. ${top(P)} 잠이 오지 않았어요.`]
      : [`햇살 좋은 아침, ${top(P)} 기지개를 쭉 켰어요.`, `"오늘은 어디로 갈까?" ${top(P)} 두근두근했어요.`, `창밖에서 새가 노래했어요. ${top(P)} 벌떡 일어났어요.`]), mi, 'happy');
    const bag = page(`${top(P)} 가방에 ${obj(pack.text)} 쏙 넣고 ${to(w.name)} 떠났어요.`, mi, 'walk', [pack.emoji, '🎒']);
    const meet = page(`${meetAt.name}에서 ${obj(friend.name)} 만났어요. "${friend.hello}"`, mi, 'happy', [friend.emoji]);
    const fun = page(any([`${and(P)} ${friend.name}, 둘이서 ${play.text}.`, `"우리 같이 놀자!" 둘은 해가 가는 줄 모르고 ${play.text}.`]), mi, 'play', [friend.emoji, play.prop]);
    const walk = page(any([`걷다 보니 ${thing.label}도 보였어요. ${thing.say}.`, `조금 더 가니 ${iga(w.spots[b]!.name)} 나왔어요. ${thing.say}.`]), b, 'walk', [thing.emoji, friend.emoji]);

    const events: Record<ThemeId, [BookPage, BookPage]> = {
      friend: [
        page(`처음에는 쑥스러웠지만 ${top(P)} 먼저 "안녕!" 하고 손을 흔들었어요.`, c, 'pat', [w.spots[c]!.friend.emoji]),
        page(`그러자 ${w.spots[c]!.friend.name}도 웃었어요. 이제 친구가 셋이 되었어요.`, c, 'happy', [friend.emoji, w.spots[c]!.friend.emoji]),
      ],
      treasure: [
        page(`바닥에 반짝이는 지도가 있었어요. 지도는 ${obj(w.spots[c]!.name)} 가리켰어요.`, b, 'walk', ['🗺️', friend.emoji]),
        page(`커다란 보물 상자를 열자 ${iga(tr.name)} 와르르! 친구와 똑같이 나눴어요.`, c, 'happy', ['🎁', tr.emoji]),
      ],
      night: [
        page(`하늘에서 별 하나가 톡 떨어졌어요. ${top(P)} 조심조심 하늘에 올려 주었어요.`, c, 'pat', ['⭐']),
        page(`친구가 작은 소리로 자장가를 불러 주었어요. 눈꺼풀이 스르르 무거워졌어요.`, c, 'pat', [friend.emoji, '🎵']),
      ],
      birthday: [
        page(`오늘은 ${P}의 생일! 친구들이 몰래 케이크를 만들고 있었어요.`, c, 'walk', ['🎂', friend.emoji]),
        page(`"생일 축하해!" ${top(P)} 촛불을 후 불고 소원을 빌었어요.`, c, 'happy', ['🎂', '🎈']),
      ],
      help: [
        page(`어디선가 훌쩍훌쩍 소리가 났어요. ${w.spots[c]!.friend.name}의 ${iga(tr.name)} 없어졌대요.`, c, 'walk', [w.spots[c]!.friend.emoji, '💧']),
        page(`${top(P)} 함께 찾아 주었어요. "찾았다!" 친구가 활짝 웃었어요.`, c, 'happy', [w.spots[c]!.friend.emoji, tr.emoji]),
      ],
      cook: [
        page(`꼬르륵! 배가 고파진 둘은 요리를 하기로 했어요. 조물조물, 보글보글.`, c, 'play', ['🍳', friend.emoji]),
        page(`짜잔! ${tr.name} 모양 쿠키가 완성됐어요. 냠냠, 정말 맛있었어요.`, c, 'happy', ['🍪', tr.emoji]),
      ],
      rain: [
        page(`톡, 토독! 갑자기 비가 내렸어요. 둘은 커다란 잎 아래로 쏙 숨었어요.`, c, 'pat', ['🌧️', '☂️']),
        page(`비가 그치자 무지개가 떴어요. "우와!" 둘은 물웅덩이를 첨벙첨벙 뛰었어요.`, c, 'play', ['🌈', friend.emoji]),
      ],
      brave: [
        page(`앞에 흔들흔들 긴 다리가 있었어요. ${top(P)} 조금 무서웠어요.`, c, 'walk', ['🌉', friend.emoji]),
        page(`"하나, 둘, 셋!" 친구 손을 잡고 끝까지 건넜어요. ${top(P)} 정말 용감했어요.`, c, 'happy', ['⭐', friend.emoji]),
      ],
    };
    const end = night
      ? page(`집에 돌아온 ${top(P)} 이불을 꼭 덮고 새근새근 잠이 들었어요. 잘 자.`, mi, 'sleep', ['🛏️', '🌙'], true)
      : page(any([`즐겁게 논 ${top(P)} 손을 흔들고 집으로 돌아왔어요. "내일 또 만나!"`, `집에 오는 길, ${top(P)} ${obj(pack.label)} 꼭 안고 방긋 웃었어요. 참 좋은 하루였어요.`]), mi, 'happy', ['🏠', friend.emoji]);
    return [start, bag, meet, fun, walk, ...events[theme], end];
  },
};
