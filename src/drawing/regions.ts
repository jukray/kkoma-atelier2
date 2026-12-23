// 색칠 영역 분석 (DOM에 의존하지 않는 순수 함수).

/** 분석 해상도. 화면 해상도와 무관하게 같은 결과가 나오도록 고정합니다. */
export const ANALYSIS = 600;

export interface RegionInfo {
  id: number;
  /** 선을 제외한 순수 면적(px) */
  area: number;
  /** 영역 안의 대표점 (분석 좌표) */
  cx: number;
  cy: number;
  /** 캔버스 가장자리에 닿는 바깥 영역 */
  exterior: boolean;
}

export interface RegionMap {
  w: number;
  h: number;
  /** 모든 픽셀의 영역 번호. 선 아래 픽셀은 가장 가까운 영역에 속합니다. */
  labels: Int32Array;
  regions: RegionInfo[];
}

export function labelRegions(barrier: Uint8Array, w: number, h: number, minArea = 30): RegionMap {
  const n = w * h;
  const labels = new Int32Array(n);
  const queue = new Int32Array(n);
  const regions: RegionInfo[] = [];
  const tiny = new Uint8Array(n);

  for (let start = 0; start < n; start++) {
    if (barrier[start] || labels[start] || tiny[start]) continue;
    const id = regions.length + 1;
    let head = 0;
    let tail = 0;
    let sx = 0;
    let sy = 0;
    let exterior = false;
    queue[tail++] = start;
    labels[start] = id;
    while (head < tail) {
      const p = queue[head++]!;
      const x = p % w;
      const y = (p / w) | 0;
      sx += x;
      sy += y;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) exterior = true;
      if (x > 0) visit(p - 1);
      if (x < w - 1) visit(p + 1);
      if (y > 0) visit(p - w);
      if (y < h - 1) visit(p + w);
    }
    function visit(q: number) {
      if (!barrier[q] && !labels[q] && !tiny[q]) {
        labels[q] = id;
        queue[tail++] = q;
      }
    }
    if (tail < minArea) {
      // 아주 작은 틈은 영역으로 보지 않고 이웃에 흡수시킵니다.
      for (let i = 0; i < tail; i++) {
        labels[queue[i]!] = 0;
        tiny[queue[i]!] = 1;
      }
      continue;
    }
    // 대표점: 무게중심에 가장 가까운 영역 내부 픽셀
    const mx = sx / tail;
    const my = sy / tail;
    let best = start;
    let bestD = Infinity;
    for (let i = 0; i < tail; i++) {
      const p = queue[i]!;
      const d = ((p % w) - mx) ** 2 + (((p / w) | 0) - my) ** 2;
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    regions.push({ id, area: tail, cx: best % w, cy: (best / w) | 0, exterior });
  }

  // 선 아래까지 색이 들어가도록 영역을 넓힙니다.
  let head = 0;
  let tail = 0;
  for (let i = 0; i < n; i++) if (labels[i]) queue[tail++] = i;
  while (head < tail) {
    const p = queue[head++]!;
    const id = labels[p]!;
    const x = p % w;
    if (x > 0 && !labels[p - 1]) { labels[p - 1] = id; queue[tail++] = p - 1; }
    if (x < w - 1 && !labels[p + 1]) { labels[p + 1] = id; queue[tail++] = p + 1; }
    if (p >= w && !labels[p - w]) { labels[p - w] = id; queue[tail++] = p - w; }
    if (p < n - w && !labels[p + w]) { labels[p + w] = id; queue[tail++] = p + w; }
  }

  return { w, h, labels, regions };
}

export function labelAt(map: RegionMap, ax: number, ay: number): number {
  const x = Math.max(0, Math.min(map.w - 1, Math.round(ax)));
  const y = Math.max(0, Math.min(map.h - 1, Math.round(ay)));
  return map.labels[y * map.w + x]!;
}

export type Segment = [number, number, number, number];

/**
 * 아이가 그린 선의 작은 틈을 메우는 보조 선분을 찾습니다.
 * 그림에는 그리지 않고 영역 분석에만 사용합니다.
 * @param strokes [x0,y0,x1,y1,...] 배열 목록
 */
export function findGapBridges(strokes: number[][], reach: number, minGap = 3, minLength = 170): Segment[] {
  const dense = strokes.map((s) => densify(s, 6));
  const bridges: Segment[] = [];
  dense.forEach((s, si) => {
    // 수염·눈·입 같은 짧은 선은 일부러 열어 둔 것으로 봅니다.
    if (s.length < 4 || arcLength(s) < minLength) return;
    for (const end of [0, s.length - 1]) {
      const p = s[end]!;
      let best: [number, number] | null = null;
      let bestD = reach;
      let touching = false;
      dense.forEach((other, oi) => {
        other.forEach((q, qi) => {
          // 자기 자신의 끝 근처 점은 제외
          if (oi === si && Math.abs(qi - end) * 6 < reach * 3) return;
          const d = Math.hypot(p[0] - q[0], p[1] - q[1]);
          if (d <= minGap) touching = true;
          else if (d < bestD) {
            bestD = d;
            best = q;
          }
        });
      });
      if (!touching && best) bridges.push([p[0], p[1], best[0], best[1]]);
    }
  });
  return bridges;
}

const arcLength = (pts: [number, number][]) =>
  pts.reduce((sum, p, i) => (i ? sum + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0);

export function densify(flat: number[], step: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const x = flat[i]!;
    const y = flat[i + 1]!;
    const prev = out[out.length - 1];
    if (prev) {
      const d = Math.hypot(x - prev[0], y - prev[1]);
      const k = Math.floor(d / step);
      const [px, py] = prev;
      for (let j = 1; j <= k; j++) out.push([px + ((x - px) * j) / (k + 1), py + ((y - py) * j) / (k + 1)]);
    }
    out.push([x, y]);
  }
  return out;
}
