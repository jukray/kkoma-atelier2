import { useEffect, useRef } from 'react';
import type { World } from '../content/worlds';

export function shuffle<T>(a: T[]): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export const emojisOf = (w: World) => [...new Set([w.treasure.emoji, ...w.spots.flatMap((s) => [s.friend.emoji, ...s.things.map((t) => t.emoji)])])];

/** 놀이를 닫으면 남은 타이머가 함께 사라집니다. */
export function useLater() {
  const ids = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => () => ids.current.forEach(clearTimeout), []);
  return (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      ids.current.delete(id);
      fn();
    }, ms);
    ids.current.add(id);
  };
}
