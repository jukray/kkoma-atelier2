// 모험 세계. 장소마다 숨은 물건, 친구, 놀거리가 있습니다.
export type WorldId = 'sea' | 'space' | 'park';
export type GameId = 'pairs' | 'catch' | 'dig';

export interface Spot {
  name: string;
  intro: string;
  /** 눌러서 노는 것 */
  things: { emoji: string; label: string; say: string; x: number; y: number; move?: 'slide' | 'swing' | 'seesaw' | 'fly' }[];
  friend: { name: string; emoji: string; hello: string };
  game?: GameId;
}

export interface World {
  id: WorldId;
  name: string;
  emoji: string;
  color: string;
  /** 숨은 물건 */
  treasure: { emoji: string; name: string };
  rewards: string[];
  spots: Spot[];
}

export const WORLDS: World[] = [
  {
    id: 'sea', name: '산호바다', emoji: '🐠', color: '#bdeaf4', treasure: { emoji: '🐚', name: '조개' }, rewards: ['pirate', 'pearl', 'tank', 'tub', 'fairy', 'boots'],
    spots: [
      { name: '산호 숲', intro: '알록달록 산호 숲이야', friend: { name: '뽀글 물고기', emoji: '🐠', hello: '뽀글뽀글, 만나서 반가워!' }, game: 'pairs',
        things: [{ emoji: '🪸', label: '산호', say: '산호가 살랑살랑 춤춰', x: 18, y: 66 }, { emoji: '🫧', label: '거품', say: '보글보글 거품이다', x: 76, y: 30 }] },
      { name: '거북이 길', intro: '거북이를 타고 가 볼까?', friend: { name: '느긋 거북', emoji: '🐢', hello: '천천히, 같이 헤엄치자' },
        things: [{ emoji: '🐢', label: '거북 타기', say: '둥실둥실, 거북이를 탔어', x: 22, y: 42, move: 'fly' }, { emoji: '🦀', label: '꽃게', say: '꽃게가 옆으로 걸어가', x: 78, y: 74 }] },
      { name: '보물 동굴', intro: '깊은 곳에 보물이 있대', friend: { name: '먹물 문어', emoji: '🐙', hello: '여덟 팔로 안녕!' }, game: 'dig',
        things: [{ emoji: '⚓', label: '닻', say: '옛날 배의 닻이야', x: 18, y: 60 }, { emoji: '🐳', label: '고래', say: '커다란 고래가 노래해', x: 74, y: 26 }] },
    ],
  },
  {
    id: 'space', name: '별빛 우주', emoji: '🚀', color: '#d8d0ff', treasure: { emoji: '⭐', name: '별' }, rewards: ['helmet', 'starglass', 'rocket', 'starpin', 'cape', 'dragon'],
    spots: [
      { name: '우주선 타는 곳', intro: '우주선을 타고 출발해', friend: { name: '삐삐 로봇', emoji: '🤖', hello: '삐삐, 탑승을 환영해요' },
        things: [{ emoji: '🚀', label: '우주선 타기', say: '삼, 이, 일, 발사!', x: 20, y: 50, move: 'fly' }, { emoji: '🛰️', label: '인공위성', say: '위성이 빙글빙글 돌아', x: 78, y: 28 }] },
      { name: '별 밭', intro: '반짝이는 별이 가득해', friend: { name: '꼬리별', emoji: '🌠', hello: '소원을 말해 봐!' }, game: 'catch',
        things: [{ emoji: '🪐', label: '고리 행성', say: '고리가 있는 행성이야', x: 20, y: 30 }, { emoji: '🌙', label: '달', say: '달님이 웃고 있어', x: 78, y: 22 }] },
      { name: '말랑 행성', intro: '새로운 행성에 도착했어', friend: { name: '초록 손님', emoji: '👽', hello: '뿅뿅, 우리 친구 하자' }, game: 'pairs',
        things: [{ emoji: '🛸', label: '비행접시', say: '비행접시가 둥둥', x: 20, y: 36, move: 'fly' }, { emoji: '🌋', label: '젤리 화산', say: '젤리가 퐁퐁 솟아', x: 76, y: 66 }] },
    ],
  },
  {
    id: 'park', name: '신나는 놀이터', emoji: '🎠', color: '#d5f2df', treasure: { emoji: '🍀', name: '네잎클로버' }, rewards: ['sneakers', 'crown', 'flower', 'horse', 'shirt', 'boots'],
    spots: [
      { name: '미끄럼틀', intro: '미끄럼틀을 타 볼까?', friend: { name: '깡총 토끼', emoji: '🐰', hello: '같이 뛰어놀자!' },
        things: [{ emoji: '🛝', label: '미끄럼틀', say: '슈우웅, 재미있다!', x: 20, y: 62, move: 'slide' }, { emoji: '🎈', label: '풍선', say: '풍선이 두둥실', x: 78, y: 28 }] },
      { name: '그네와 시소', intro: '그네랑 시소가 있어', friend: { name: '멍멍 강아지', emoji: '🐶', hello: '멍멍! 시소 타자' }, game: 'catch',
        things: [{ emoji: '🪢', label: '그네 타기', say: '앞으로 뒤로, 높이 높이', x: 20, y: 40, move: 'swing' }, { emoji: '⚖️', label: '시소 타기', say: '올라갔다 내려갔다', x: 78, y: 70, move: 'seesaw' }] },
      { name: '모래밭', intro: '모래놀이를 하자', friend: { name: '도토리 다람쥐', emoji: '🐿️', hello: '도토리 나눠 줄게' }, game: 'dig',
        things: [{ emoji: '🏰', label: '모래성', say: '멋진 모래성이야', x: 20, y: 68 }, { emoji: '🪣', label: '양동이', say: '모래를 가득 담자', x: 76, y: 74 }] },
    ],
  },
];

export const worldById = (id: WorldId) => WORLDS.find((w) => w.id === id)!;
