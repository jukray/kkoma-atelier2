// 먹이와 마실 것. 펫마다 가장 좋아하는 음식이 하나씩 있습니다.
export interface Food {
  emoji: string;
  name: string;
}
export const FOOD_GROUPS: { id: string; name: string; emoji: string; drink?: boolean; foods: Food[] }[] = [
  { id: 'fruit', name: '과일', emoji: '🍎', foods: [['🍎', '사과'], ['🍌', '바나나'], ['🍓', '딸기'], ['🍇', '포도'], ['🍉', '수박'], ['🍊', '귤'], ['🍑', '복숭아'], ['🍍', '파인애플']].map(([emoji, name]) => ({ emoji: emoji!, name: name! })) },
  { id: 'meal', name: '식사', emoji: '🍚', foods: [['🍚', '밥'], ['🍙', '주먹밥'], ['🍜', '국수'], ['🍞', '빵'], ['🍳', '달걀'], ['🍗', '닭고기'], ['🐟', '생선'], ['🍕', '피자']].map(([emoji, name]) => ({ emoji: emoji!, name: name! })) },
  { id: 'veg', name: '채소', emoji: '🥕', foods: [['🥕', '당근'], ['🌽', '옥수수'], ['🥦', '브로콜리'], ['🍅', '토마토'], ['🥒', '오이'], ['🍠', '고구마'], ['🥔', '감자'], ['🎃', '호박']].map(([emoji, name]) => ({ emoji: emoji!, name: name! })) },
  { id: 'snack', name: '간식', emoji: '🍪', foods: [['🍪', '쿠키'], ['🍰', '케이크'], ['🍩', '도넛'], ['🍦', '아이스크림'], ['🍭', '막대사탕'], ['🍫', '초콜릿'], ['🍮', '푸딩'], ['🍿', '팝콘']].map(([emoji, name]) => ({ emoji: emoji!, name: name! })) },
];
export const DRINKS: Food[] = [['💧', '물'], ['🥛', '우유'], ['🧃', '주스'], ['🍵', '보리차'], ['🍹', '과일 음료'], ['☕', '따뜻한 코코아']].map(([emoji, name]) => ({ emoji: emoji!, name: name! }));

export function favoriteFood(petId: string): Food {
  const all = FOOD_GROUPS.flatMap((g) => g.foods);
  let h = 0;
  for (const c of petId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return all[h % all.length]!;
}
