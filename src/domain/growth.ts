// 성장: 접속 시간이 아니라 함께 한 놀이로 자랍니다.
import type { Pet } from './types';

export const STAGES = [
  { name: '아기', at: 0, scale: 0.8 },
  { name: '어린이', at: 8, scale: 0.9 },
  { name: '청소년', at: 20, scale: 0.98 },
  { name: '어른', at: 40, scale: 1.05 },
];

export function growthPoints(pet: Pet): number {
  return Object.values(pet.care).reduce((a, b) => a + b, 0) + (pet.adventures ?? 0) * 3;
}

export function growth(pet: Pet) {
  const p = growthPoints(pet);
  let index = 0;
  while (index < STAGES.length - 1 && p >= STAGES[index + 1]!.at) index++;
  const cur = STAGES[index]!;
  const next = STAGES[index + 1];
  return { index, name: cur.name, scale: cur.scale, progress: next ? (p - cur.at) / (next.at - cur.at) : 1 };
}
