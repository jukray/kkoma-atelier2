// 놀이 난이도. 아이에게 보이지 않게, 잘하면 조금 어렵게 하고 헤매면 쉽게 합니다.
import type { GameId } from '../content/worlds';

export type Level = 0 | 1 | 2 | 3;
export type Skill = Partial<Record<GameId, Level>>;

export const levelOf = (skill: Skill | undefined, game: GameId): Level => skill?.[game] ?? (game === 'melody' ? 0 : 1);

export function nextLevel(level: Level, mistakes: number): Level {
  if (mistakes <= 1) return Math.min(3, level + 1) as Level;
  return mistakes >= 4 ? (Math.max(0, level - 1) as Level) : level;
}

/** 난이도별 놀이 규칙 (쉬움 → 어려움) */
export const RULES = {
  pairs: { pairs: [2, 3, 4, 6] },
  catch: { total: [5, 8, 10, 12], seconds: [7, 5, 4, 3.2] },
  dig: { clear: [0.45, 0.6, 0.7, 0.8] },
  count: { max: [3, 5, 7, 9] },
  shadow: { choices: [2, 3, 4, 4] },
  melody: { pads: [2, 4, 4, 4], from: [1, 2, 2, 3], to: [2, 3, 4, 5], pace: [900, 750, 650, 550] },
} as const;
