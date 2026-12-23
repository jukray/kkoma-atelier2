// 테스트용: 캔버스 없이 선을 래스터화합니다.
import type { Pt } from '../src/domain/types';

export function rasterize(strokes: Pt[][], size: number, width: number): Uint8Array {
  const out = new Uint8Array(size * size);
  const k = size / 1000;
  const r = (width * k) / 2;
  for (const s of strokes) {
    for (let i = 0; i < s.length; i++) {
      const [ax, ay] = s[i]!;
      const [bx, by] = s[Math.min(i + 1, s.length - 1)]!;
      const len = Math.hypot(bx - ax, by - ay) * k;
      const n = Math.max(1, Math.ceil(len));
      for (let j = 0; j <= n; j++) {
        const x = (ax + ((bx - ax) * j) / n) * k;
        const y = (ay + ((by - ay) * j) / n) * k;
        for (let dy = Math.floor(y - r); dy <= y + r; dy++)
          for (let dx = Math.floor(x - r); dx <= x + r; dx++)
            if (dx >= 0 && dy >= 0 && dx < size && dy < size && (dx - x) ** 2 + (dy - y) ** 2 <= r * r) out[dy * size + dx] = 1;
      }
    }
  }
  return out;
}
