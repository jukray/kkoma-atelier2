// 돌봄 규칙. 순수 함수만 둡니다.
// 원칙: 자리를 비운 시간 때문에 어떤 수치도 나빠지지 않습니다.
import type { CareAction, Pet, PetStats } from './types';

/** 수치는 이 아래로 내려가지 않습니다. 펫은 아프거나 슬퍼지지 않습니다. */
export const FLOOR = 40;
export const CEIL = 100;

export const INITIAL_STATS: PetStats = { full: 60, clean: 70, happy: 80, energy: 90 };
export const INITIAL_CARE: Record<CareAction, number> = { feed: 0, drink: 0, wash: 0, play: 0, sleep: 0, pat: 0 };

const EFFECTS: Record<CareAction, Partial<PetStats>> = {
  feed: { full: 25, happy: 5 },
  drink: { full: 10, happy: 4 },
  wash: { clean: 40, happy: 8 },
  play: { happy: 20, energy: -12, full: -8, clean: -10 },
  sleep: { energy: 100, happy: 5 },
  pat: { happy: 6 },
};

const clamp = (v: number) => Math.max(FLOOR, Math.min(CEIL, Math.round(v)));

export function applyCare(stats: PetStats, action: CareAction): PetStats {
  const e = EFFECTS[action];
  return {
    full: clamp(stats.full + (e.full ?? 0)),
    clean: clamp(stats.clean + (e.clean ?? 0)),
    happy: clamp(stats.happy + (e.happy ?? 0)),
    energy: clamp(stats.energy + (e.energy ?? 0)),
  };
}

/** 쉬는 동안에는 기운만 회복됩니다. */
export function restWhileAway(stats: PetStats, awayMs: number): PetStats {
  const hours = Math.max(0, awayMs) / 3_600_000;
  return { ...stats, energy: clamp(stats.energy + hours * 40) };
}

export function careFor(pet: Pet, action: CareAction, now = Date.now()): Pet {
  return {
    ...pet,
    stats: applyCare(pet.stats, action),
    care: { ...pet.care, [action]: pet.care[action] + 1 },
    lastSeenAt: now,
  };
}
