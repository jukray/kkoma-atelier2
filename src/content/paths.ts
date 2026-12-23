// 도안 작성용 도형 도우미. 모든 결과는 "그리는 순서대로 놓인 점 배열"입니다.
import type { Pt } from '../domain/types';

const rad = (d: number) => (d * Math.PI) / 180;

/** 각도: 0=오른쪽, 90=아래, -90=위. a0에서 a1 방향으로 그립니다. */
export function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Pt[] {
  const n = Math.max(4, Math.ceil((Math.abs(a1 - a0) / 360) * Math.max(16, (rx + ry) / 6)));
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = rad(a0 + ((a1 - a0) * i) / n);
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)] as Pt;
  });
}

export const oval = (cx: number, cy: number, rx: number, ry = rx, start = -90) => arc(cx, cy, rx, ry, start, start + 360);

export function line(...pts: Pt[]): Pt[] {
  const out: Pt[] = [pts[0]!];
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]!;
    const [bx, by] = pts[i]!;
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 20));
    for (let j = 1; j <= n; j++) out.push([ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  }
  return out;
}

export function quad(a: Pt, c: Pt, b: Pt): Pt[] {
  return Array.from({ length: 19 }, (_, i) => {
    const t = i / 18;
    const u = 1 - t;
    return [u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]] as Pt;
  });
}

export function cubic(a: Pt, c1: Pt, c2: Pt, b: Pt): Pt[] {
  return Array.from({ length: 27 }, (_, i) => {
    const t = i / 26;
    const u = 1 - t;
    const f = (k: 0 | 1) => u * u * u * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t * t * t * b[k];
    return [f(0), f(1)] as Pt;
  });
}

export const join = (...parts: Pt[][]): Pt[] => parts.flatMap((p, i) => (i ? p.slice(1) : p));

export const mirror = (pts: Pt[], axis = 500): Pt[] => pts.map(([x, y]) => [axis * 2 - x, y]);

/** 구름처럼 볼록볼록한 닫힌 선. 아래 가운데에서 시작합니다. */
export function scallop(cx: number, cy: number, rx: number, ry: number, n: number, bulge: number): Pt[] {
  const at = (deg: number, k = 1): Pt => [cx + rx * k * Math.cos(rad(deg)), cy + ry * k * Math.sin(rad(deg))];
  const step = 360 / n;
  return join(...Array.from({ length: n }, (_, i) => quad(at(90 + i * step), at(90 + (i + 0.5) * step, 1 + bulge), at(90 + (i + 1) * step))));
}

export function pathD(pts: Pt[]): string {
  return pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
}
