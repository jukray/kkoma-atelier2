// 옷·액세서리와 가구. 100x100 상자 안의 도형 목록이라 화면(SVG)과 펫(Canvas)에서 같이 씁니다.
export type Slot = 'hat' | 'glasses' | 'neck' | 'clothes' | 'shoes' | 'wings' | 'deco';
export type Kind = Slot | 'furniture';
export type Use = 'sleep' | 'sit' | 'play' | 'eat' | 'wash' | 'light' | 'look';
export type Layer = [d: string, fill: string];

export interface Item {
  id: string;
  name: string;
  kind: Kind;
  layers: Layer[];
  /** 가구: 방 너비에 대한 크기 비율 */
  w?: number;
  use?: Use;
}

const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0z`;
const box = (x: number, y: number, w: number, h: number, r = 4) =>
  `M${x + r} ${y}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - 2 * r}q0 ${r} ${-r} ${r}h${-(w - 2 * r)}q${-r} 0 ${-r} ${-r}v${-(h - 2 * r)}q0 ${-r} ${r} ${-r}z`;
const star = (x: number, y: number, r: number) =>
  'M' + Array.from({ length: 10 }, (_, i) => {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const k = i % 2 ? r * 0.45 : r;
    return `${(x + Math.cos(a) * k).toFixed(1)} ${(y + Math.sin(a) * k).toFixed(1)}`;
  }).join('L') + 'z';

const item = (id: string, name: string, kind: Kind, layers: Layer[], extra: Partial<Item> = {}): Item => ({ id, name, kind, layers, ...extra });

export const ITEMS: Item[] = [
  item('party', '고깔모자', 'hat', [['M50 8L82 92H18z', '#ff85b3'], ['M34 52L66 52L72 68H28z', '#ffd23f'], [circle(50, 10, 10), '#59c3f5']]),
  item('crown', '왕관', 'hat', [['M14 90V36l20 20 16-34 16 34 20-20v54z', '#ffd23f'], [circle(50, 72, 8), '#ff5a5f']]),
  item('pirate', '바다 모자', 'hat', [['M8 78Q50 -6 92 78z', '#3f6fe0'], [box(6, 74, 88, 16, 8), '#fff'], [star(50, 50, 13), '#ffd23f']]),
  item('helmet', '우주 헬멧', 'hat', [['M12 90Q6 10 50 10T88 90H70Q70 36 50 36T30 90z', '#e8f4ff'], [circle(50, 12, 8), '#ff5a5f']]),
  item('round', '동글 안경', 'glasses', [[circle(26, 50, 20), 'rgba(198,230,255,.45)'], [circle(74, 50, 20), 'rgba(198,230,255,.45)'], ['M46 48q4-6 8 0', 'none']]),
  item('starglass', '별 안경', 'glasses', [[star(26, 50, 26), 'rgba(255,210,63,.55)'], [star(74, 50, 26), 'rgba(255,210,63,.55)'], ['M44 50h12', 'none']]),
  item('ribbon', '리본', 'neck', [['M50 50L14 28v44zM50 50l36-22v44z', '#ff5a5f'], [circle(50, 50, 11), '#ffd23f']]),
  item('pearl', '진주 목걸이', 'neck', [['M10 30Q50 90 90 30', 'none'], ...[[18, 42], [32, 55], [50, 60], [68, 55], [82, 42]].map(([x, y]): Layer => [circle(x!, y!, 8), '#fff'])]),
  item('shirt', '줄무늬 옷', 'clothes', [['M24 14h52l20 22-14 14-6-6v44H24V44l-6 6L4 36z', '#59c3f5'], [box(24, 52, 52, 10, 2), '#fff'], [box(24, 70, 52, 10, 2), '#fff']]),
  item('cape', '망토', 'clothes', [['M28 10h44l20 78q-21-12-42 0-21-12-42 0z', '#9b6ee8'], [circle(50, 14, 8), '#ffd23f']]),
  item('boots', '장화', 'shoes', [['M12 30h22v34h12v22H12zM88 30H66v34H54v22h34z', '#ffd23f']]),
  item('sneakers', '운동화', 'shoes', [['M8 62h20q4 10 18 12v14H8zM92 62H72q-4 10-18 12v14h38z', '#ff5a5f']]),
  item('fairy', '요정 날개', 'wings', [['M50 54C30 4 2 14 8 44s26 24 42 10C36 58 16 70 24 86s24-2 26-32zM50 54C70 4 98 14 92 44S66 68 50 54c14 4 34 16 26 32S52 84 50 54z', '#d9c8ff']]),
  item('dragon', '꼬마 용 날개', 'wings', [['M46 60L6 18q-6 34 6 56l10-12 8 16 8-14 8 12zM54 60l40-42q6 34-6 56L78 62l-8 16-8-14-8 12z', '#8ed16f']]),
  item('flower', '꽃 장식', 'deco', [...[[50, 24], [76, 44], [66, 74], [34, 74], [24, 44]].map(([x, y]): Layer => [circle(x!, y!, 18), '#ff85b3']), [circle(50, 52, 16), '#ffd23f']]),
  item('starpin', '별 핀', 'deco', [[star(50, 52, 44), '#ffd23f']]),

  item('beanie', '털모자', 'hat', [['M16 80Q18 24 50 24T84 80z', '#ff7a6b'], [box(12, 72, 76, 18, 8), '#fff'], [circle(50, 18, 13), '#fff']]),
  item('leaf', '새싹 핀', 'hat', [['M50 92V52', 'none'], ['M50 56Q10 54 14 20q34 0 36 36zM50 56q40-2 36-36-34 0-36 36z', '#8ed16f']]),
  item('sunglass', '선글라스', 'glasses', [[box(6, 34, 36, 30, 12), '#3f6fe0'], [box(58, 34, 36, 30, 12), '#3f6fe0'], ['M42 44h16', 'none']]),
  item('scarf', '목도리', 'neck', [[box(14, 34, 72, 22, 11), '#2fae72'], [box(58, 50, 18, 40, 5), '#2fae72'], ['M58 76h18', 'none']]),
  item('angel', '천사 날개', 'wings', [['M46 54Q30 14 4 22q0 18 14 20-12 4-8 18 12 2 18-2-8 10 2 18 14-6 16-22zM54 54q16-40 42-32 0 18-14 20 12 4 8 18-12 2-18-2 8 10-2 18-14-6-16-22z', '#fff']]),

  item('snowman', '눈사람', 'furniture', [[circle(50, 66, 26), '#fff'], [circle(50, 30, 18), '#fff'], ['M50 32l20 6-20 4z', '#ff8a3d'], [circle(43, 26, 3), '#3d3356'], [circle(57, 26, 3), '#3d3356'], [box(28, 44, 44, 10, 5), '#ff5a5f']], { w: 0.22, use: 'play' }),
  item('dinoegg', '공룡 알', 'furniture', [['M50 8q34 30 30 58T50 92Q22 92 20 66T50 8z', '#f6e6b8'], [circle(40, 40, 8), '#8ed16f'], [circle(62, 62, 10), '#8ed16f'], [circle(36, 70, 6), '#8ed16f']], { w: 0.2, use: 'look' }),
  item('candytree', '사탕 나무', 'furniture', [[box(45, 52, 10, 40), '#c98b5a'], [circle(50, 34, 30), '#ff85b3'], ['M50 34m-16 0a16 16 0 1 1 16 16a9 9 0 1 1 0-18', 'none']], { w: 0.22, use: 'eat' }),
  item('cloudbed', '구름 침대', 'furniture', [['M18 78q-16-2-12-18 2-12 18-10 4-18 24-14 12-18 32-4 18 0 16 18 10 26-16 28z', '#fff'], [star(78, 22, 10), '#ffd23f']], { w: 0.42, use: 'sleep' }),
  item('bed', '포근 침대', 'furniture', [[box(6, 30, 14, 62), '#c98b5a'], [box(10, 56, 84, 26, 8), '#b9a2ff'], [box(20, 44, 28, 18, 8), '#fff'], [box(84, 50, 10, 42), '#c98b5a']], { w: 0.42, use: 'sleep' }),
  item('sofa', '말랑 소파', 'furniture', [[box(16, 30, 68, 42, 16), '#ff9d8a'], [box(6, 50, 20, 34, 10), '#ff7a6b'], [box(74, 50, 20, 34, 10), '#ff7a6b'], [box(20, 62, 60, 22, 8), '#ffc0b4']], { w: 0.4, use: 'sit' }),
  item('toybox', '장난감 상자', 'furniture', [[circle(34, 40, 16), '#59c3f5'], [box(52, 22, 24, 24), '#ffd23f'], [box(14, 46, 72, 44, 8), '#2fae72'], [star(50, 68, 13), '#fff']], { w: 0.25, use: 'play' }),
  item('table', '간식 탁자', 'furniture', [[circle(38, 38, 12), '#ff5a5f'], [circle(62, 40, 10), '#ffac5c'], [box(10, 48, 80, 12, 6), '#c98b5a'], [box(20, 60, 8, 32), '#c98b5a'], [box(72, 60, 8, 32), '#c98b5a']], { w: 0.3, use: 'eat' }),
  item('lamp', '달님 조명', 'furniture', [[box(46, 48, 8, 40), '#c98b5a'], [box(30, 84, 40, 10), '#c98b5a'], ['M28 50L38 12h24l10 38z', '#ffe680']], { w: 0.18, use: 'light' }),
  item('plant', '화분', 'furniture', [['M50 62Q14 52 18 20q30 4 32 42zM50 62q36-10 32-42-30 4-32 42zM50 62Q34 30 50 6q16 24 0 56z', '#8ed16f'], ['M30 62h40l-6 30H36z', '#e8735f']], { w: 0.2, use: 'look' }),
  item('tub', '거품 욕조', 'furniture', [[circle(30, 42, 12), '#fff'], [circle(50, 36, 16), '#fff'], [circle(70, 44, 11), '#fff'], ['M8 48h84q-2 34-22 38H30Q10 82 8 48z', '#c6e6ff']], { w: 0.36, use: 'wash' }),
  item('tank', '작은 어항', 'furniture', [[box(12, 28, 76, 54, 12), '#bde3ff'], ['M32 56q14-16 30 0-16 16-30 0zM60 56l14-10v20z', '#ffac5c'], [box(20, 82, 60, 10), '#c98b5a']], { w: 0.26, use: 'look' }),
  item('rocket', '로켓 장난감', 'furniture', [['M50 6q22 20 18 62H32Q28 26 50 6z', '#fff'], ['M32 52L14 82h20zM68 52l18 30H66z', '#ff5a5f'], [circle(50, 36, 10), '#59c3f5'], ['M38 70h24l-12 24z', '#ffd23f']], { w: 0.2, use: 'play' }),
  item('horse', '흔들 목마', 'furniture', [['M24 56V36l-12 6 6-24 14 4 6 20h26q14 2 14 14v12z', '#f6d9a8'], ['M32 64l-6 18M70 64l6 18', 'none'], ['M10 78q40 24 80 0-40 12-80 0z', '#c98b5a']], { w: 0.28, use: 'play' }),
];

export const itemById = (id?: string) => ITEMS.find((i) => i.id === id);

export const SLOTS: { id: Slot; name: string }[] = [
  { id: 'hat', name: '모자' }, { id: 'glasses', name: '안경' }, { id: 'neck', name: '목걸이' }, { id: 'clothes', name: '옷' },
  { id: 'shoes', name: '신발' }, { id: 'wings', name: '날개' }, { id: 'deco', name: '장식' },
];

/** 처음부터 가지고 있는 것 */
export const STARTERS = ['party', 'ribbon', 'round', 'bed', 'sofa', 'toybox', 'lamp', 'plant', 'table'];

/** 아직 없는 것 중 하나. 모두 모았으면 undefined */
export function nextReward(owned: string[], pool: string[], random = Math.random): string | undefined {
  const all = [...STARTERS, ...owned];
  let left = pool.filter((id) => !all.includes(id));
  if (!left.length) left = ITEMS.map((i) => i.id).filter((id) => !all.includes(id));
  return left[(random() * left.length) | 0];
}
