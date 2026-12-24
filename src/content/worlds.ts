// 모험 세계. 장소마다 숨은 물건, 친구, 놀거리가 있습니다.
export type WorldId = 'sea' | 'space' | 'park' | 'dino' | 'snow' | 'candy' | 'sky';
export type GameId = 'pairs' | 'catch' | 'dig' | 'count' | 'shadow' | 'melody';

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
      { name: '거북이 길', intro: '거북이를 타고 가 볼까?', friend: { name: '느긋 거북', emoji: '🐢', hello: '천천히, 같이 헤엄치자' }, game: 'count',
        things: [{ emoji: '🐢', label: '거북 타기', say: '둥실둥실, 거북이를 탔어', x: 22, y: 42, move: 'fly' }, { emoji: '🦀', label: '꽃게', say: '꽃게가 옆으로 걸어가', x: 78, y: 74 }] },
      { name: '보물 동굴', intro: '깊은 곳에 보물이 있대', friend: { name: '먹물 문어', emoji: '🐙', hello: '여덟 팔로 안녕!' }, game: 'dig',
        things: [{ emoji: '⚓', label: '닻', say: '옛날 배의 닻이야', x: 18, y: 60 }, { emoji: '🐳', label: '고래', say: '커다란 고래가 노래해', x: 74, y: 26 }] },
    ],
  },
  {
    id: 'space', name: '별빛 우주', emoji: '🚀', color: '#d8d0ff', treasure: { emoji: '⭐', name: '별' }, rewards: ['helmet', 'starglass', 'rocket', 'starpin', 'cape', 'dragon'],
    spots: [
      { name: '우주선 타는 곳', intro: '우주선을 타고 출발해', friend: { name: '삐삐 로봇', emoji: '🤖', hello: '삐삐, 탑승을 환영해요' }, game: 'melody',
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
      { name: '미끄럼틀', intro: '미끄럼틀을 타 볼까?', friend: { name: '깡총 토끼', emoji: '🐰', hello: '같이 뛰어놀자!' }, game: 'shadow',
        things: [{ emoji: '🛝', label: '미끄럼틀', say: '슈우웅, 재미있다!', x: 20, y: 62, move: 'slide' }, { emoji: '🎈', label: '풍선', say: '풍선이 두둥실', x: 78, y: 28 }] },
      { name: '그네와 시소', intro: '그네랑 시소가 있어', friend: { name: '멍멍 강아지', emoji: '🐶', hello: '멍멍! 시소 타자' }, game: 'catch',
        things: [{ emoji: '🪢', label: '그네 타기', say: '앞으로 뒤로, 높이 높이', x: 20, y: 40, move: 'swing' }, { emoji: '⚖️', label: '시소 타기', say: '올라갔다 내려갔다', x: 78, y: 70, move: 'seesaw' }] },
      { name: '모래밭', intro: '모래놀이를 하자', friend: { name: '도토리 다람쥐', emoji: '🐿️', hello: '도토리 나눠 줄게' }, game: 'dig',
        things: [{ emoji: '🏰', label: '모래성', say: '멋진 모래성이야', x: 20, y: 68 }, { emoji: '🪣', label: '양동이', say: '모래를 가득 담자', x: 76, y: 74 }] },
    ],
  },
  {
    id: 'dino', name: '공룡 숲', emoji: '🦕', color: '#d9efb5', treasure: { emoji: '🥚', name: '알' }, rewards: ['dinoegg', 'dragon', 'leaf', 'boots', 'horse'],
    spots: [
      { name: '큰 나뭇잎 길', intro: '커다란 나뭇잎 사이로 걸어가', friend: { name: '목긴 공룡', emoji: '🦕', hello: '높은 곳 구경시켜 줄게' }, game: 'shadow',
        things: [{ emoji: '🌿', label: '커다란 잎', say: '나뭇잎이 우산만 해', x: 18, y: 62 }, { emoji: '🦕', label: '목 타기', say: '와, 구름까지 보여', x: 76, y: 40, move: 'fly' }] },
      { name: '화산 언덕', intro: '멀리서 화산이 퐁퐁', friend: { name: '용감한 티라노', emoji: '🦖', hello: '크앙! 사실은 반가워' }, game: 'count',
        things: [{ emoji: '🌋', label: '화산', say: '퐁! 연기가 나왔어', x: 20, y: 34 }, { emoji: '🪨', label: '바위', say: '바위 미끄럼틀이다', x: 76, y: 70, move: 'slide' }] },
      { name: '알 둥지', intro: '공룡 알이 있는 둥지야', friend: { name: '아기 공룡', emoji: '🐣', hello: '삐약, 방금 태어났어' }, game: 'dig',
        things: [{ emoji: '🥚', label: '흔들리는 알', say: '알이 톡톡 움직여', x: 20, y: 70 }, { emoji: '🦴', label: '커다란 뼈', say: '아주 옛날 뼈야', x: 76, y: 64 }] },
    ],
  },
  {
    id: 'snow', name: '눈꽃 마을', emoji: '⛄', color: '#dcefff', treasure: { emoji: '❄️', name: '눈송이' }, rewards: ['beanie', 'scarf', 'snowman', 'angel', 'cape'],
    spots: [
      { name: '눈 언덕', intro: '뽀득뽀득 눈을 밟아', friend: { name: '하얀 곰', emoji: '🐻', hello: '폭신한 눈사람 만들자' }, game: 'catch',
        things: [{ emoji: '🛷', label: '썰매', say: '씽씽, 썰매가 달려', x: 20, y: 66, move: 'slide' }, { emoji: '⛄', label: '눈사람', say: '눈사람이 인사해', x: 76, y: 62 }] },
      { name: '얼음 호수', intro: '반짝반짝 얼음 호수야', friend: { name: '뒤뚱 펭귄', emoji: '🐧', hello: '미끄러지기 놀이 하자' }, game: 'melody',
        things: [{ emoji: '⛸️', label: '스케이트', say: '빙글빙글 돌아', x: 20, y: 60, move: 'swing' }, { emoji: '🎣', label: '얼음 낚시', say: '물고기야 안녕', x: 78, y: 70 }] },
      { name: '따뜻한 오두막', intro: '오두막에서 몸을 녹이자', friend: { name: '목도리 여우', emoji: '🦊', hello: '코코아 한 잔 할래?' }, game: 'shadow',
        things: [{ emoji: '🔥', label: '난로', say: '타닥타닥 따뜻해', x: 18, y: 66 }, { emoji: '🎄', label: '반짝 나무', say: '불빛이 반짝여', x: 76, y: 42 }] },
    ],
  },
  {
    id: 'candy', name: '과자 나라', emoji: '🍭', color: '#ffe0ec', treasure: { emoji: '🍬', name: '사탕' }, rewards: ['candytree', 'crown', 'flower', 'ribbon', 'shirt', 'tank'],
    spots: [
      { name: '사탕 길', intro: '달콤한 냄새가 나', friend: { name: '젤리 곰', emoji: '🧸', hello: '말랑말랑 안아 줄게' }, game: 'count',
        things: [{ emoji: '🍭', label: '막대사탕', say: '빙글빙글 사탕이야', x: 18, y: 50 }, { emoji: '🍩', label: '도넛 타기', say: '도넛이 데굴데굴', x: 76, y: 70, move: 'seesaw' }] },
      { name: '케이크 성', intro: '커다란 케이크 성이야', friend: { name: '꼬마 요리사', emoji: '🐭', hello: '같이 케이크 꾸미자' }, game: 'melody',
        things: [{ emoji: '🎂', label: '케이크', say: '촛불을 후 불었어', x: 20, y: 60 }, { emoji: '🍓', label: '딸기 트램펄린', say: '퐁퐁 뛰어올라', x: 76, y: 66, move: 'fly' }] },
      { name: '초코 강', intro: '초콜릿 강이 흘러', friend: { name: '초코 오리', emoji: '🦆', hello: '꽥꽥, 배 타러 와' }, game: 'pairs',
        things: [{ emoji: '🚣', label: '과자 배', say: '둥실둥실 배를 타', x: 22, y: 62, move: 'swing' }, { emoji: '🍫', label: '초코 다리', say: '다리를 건너자', x: 76, y: 56 }] },
    ],
  },
  {
    id: 'sky', name: '구름 하늘', emoji: '🌈', color: '#d7ecff', treasure: { emoji: '🪶', name: '깃털' }, rewards: ['cloudbed', 'angel', 'fairy', 'sunglass', 'starpin'],
    spots: [
      { name: '폭신 구름', intro: '구름 위를 통통 뛰어', friend: { name: '구름 양', emoji: '🐑', hello: '내 털은 구름이야' }, game: 'melody',
        things: [{ emoji: '☁️', label: '구름 점프', say: '통! 통! 높이 뛰어', x: 20, y: 60, move: 'fly' }, { emoji: '🎈', label: '풍선', say: '풍선이 두둥실', x: 78, y: 30 }] },
      { name: '무지개 다리', intro: '일곱 빛깔 다리야', friend: { name: '무지개 유니콘', emoji: '🦄', hello: '무지개 타고 가자' }, game: 'shadow',
        things: [{ emoji: '🌈', label: '무지개 미끄럼틀', say: '무지개를 타고 슝', x: 24, y: 44, move: 'slide' }, { emoji: '🪁', label: '연', say: '연이 훨훨 날아', x: 76, y: 30 }] },
      { name: '바람 정거장', intro: '바람이 살랑살랑', friend: { name: '똑똑 부엉이', emoji: '🦉', hello: '부엉, 별 이야기 해 줄게' }, game: 'count',
        things: [{ emoji: '🎐', label: '바람 종', say: '딸랑딸랑', x: 18, y: 36 }, { emoji: '🚁', label: '하늘 버스', say: '하늘을 빙 돌아', x: 76, y: 56, move: 'fly' }] },
    ],
  },
];

export const worldById = (id: WorldId) => WORLDS.find((w) => w.id === id)!;

/** 친구가 부탁하는 물건 */
export const WANTS: [string, string][] = [['🍎', '사과'], ['🌸', '꽃'], ['🎈', '풍선'], ['⚽', '공'], ['🎁', '선물'], ['🍪', '쿠키'], ['📕', '책'], ['🧸', '곰 인형'], ['🔔', '종'], ['🍌', '바나나']];
