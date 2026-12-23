// 작업실 창밖의 시간과 계절
export type PartOfDay = 'morning' | 'day' | 'evening' | 'night';
export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export function partOfDay(hour: number): PartOfDay {
  if (hour < 6 || hour >= 20) return 'night';
  if (hour < 10) return 'morning';
  return hour < 17 ? 'day' : 'evening';
}

/** month: 1~12 */
export function seasonOf(month: number): Season {
  if (month <= 2 || month === 12) return 'winter';
  if (month <= 5) return 'spring';
  return month <= 8 ? 'summer' : 'autumn';
}

export const FALLING: Record<Season, string> = { spring: '🌸', summer: '', autumn: '🍂', winter: '❄️' };
