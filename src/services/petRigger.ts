// 그림 → 펫 변환. 아이가 그린 픽셀을 그대로 쓰고 배경만 떼어 냅니다.
// 추후 자동 리깅 AI를 붙일 때는 PetRigger를 구현해 교체합니다.
import { LOGICAL, type FaceSpec, type Pt } from '../domain/types';
import { makeCanvas } from '../drawing/brushes';
import type { DrawingEngine } from '../drawing/engine';
import { ANALYSIS } from '../drawing/regions';

export interface Cutout {
  sprite: HTMLCanvasElement;
  /** 그림 좌표(0~1000) → 스프라이트 좌표(0~1) */
  toSprite(p: Pt): Pt;
  toLogical(p: Pt): Pt;
}

export interface PetRigger {
  cutout(engine: DrawingEngine): Cutout;
}

const OUT = 900;

function alphaOf(src: CanvasImageSource): Uint8ClampedArray {
  const c = makeCanvas(ANALYSIS);
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, ANALYSIS, ANALYSIS);
  return g.getImageData(0, 0, ANALYSIS, ANALYSIS).data;
}

function maskCanvas(mask: Uint8Array, color = '#000'): HTMLCanvasElement {
  const c = makeCanvas(ANALYSIS);
  const g = c.getContext('2d')!;
  const img = g.createImageData(ANALYSIS, ANALYSIS);
  for (let i = 0; i < mask.length; i++) if (mask[i]) img.data[i * 4 + 3] = 255;
  g.putImageData(img, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, ANALYSIS, ANALYSIS);
  return c;
}

/**
 * 선이 덜 닫힌 그림의 몸통을 찾습니다. 선을 부풀려 틈을 막고, 바깥을 구한 뒤 같은 만큼 되돌립니다.
 * 그림 자체는 바꾸지 않고 몸에 흰 바탕을 깔 범위만 정합니다.
 */
function closedBody(lineMask: Uint8Array, r: number): { body: Uint8Array; area: number } {
  const n = ANALYSIS * ANALYSIS;
  const wide = alphaOf(dilate(maskCanvas(lineMask), r));
  const outside = new Uint8Array(n);
  const queue = new Int32Array(n);
  let tail = 0;
  const visit = (p: number) => {
    if (!outside[p] && wide[p * 4 + 3]! < 128) {
      outside[p] = 1;
      queue[tail++] = p;
    }
  };
  for (let i = 0; i < ANALYSIS; i++) {
    visit(i);
    visit(n - ANALYSIS + i);
    visit(i * ANALYSIS);
    visit(i * ANALYSIS + ANALYSIS - 1);
  }
  for (let head = 0; head < tail; head++) {
    const p = queue[head]!;
    const x = p % ANALYSIS;
    if (x > 0) visit(p - 1);
    if (x < ANALYSIS - 1) visit(p + 1);
    if (p >= ANALYSIS) visit(p - ANALYSIS);
    if (p < n - ANALYSIS) visit(p + ANALYSIS);
  }
  const back = alphaOf(dilate(maskCanvas(outside), r));
  const body = new Uint8Array(n);
  let area = 0;
  for (let i = 0; i < n; i++) {
    if (back[i * 4 + 3]! < 128) {
      body[i] = 1;
      area++;
    }
  }
  return { body, area };
}

/** 둥근 테두리를 위해 여러 방향으로 겹쳐 그려 넓힙니다. */
function dilate(src: HTMLCanvasElement, r: number): HTMLCanvasElement {
  const c = makeCanvas(src.width);
  const g = c.getContext('2d')!;
  g.drawImage(src, 0, 0);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.drawImage(src, Math.cos(a) * r, Math.sin(a) * r);
    g.drawImage(src, (Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2);
  }
  return c;
}

export const stickerRigger: PetRigger = {
  cutout(engine) {
    const map = engine.regions();
    const exterior = new Set(map.regions.filter((r) => r.exterior).map((r) => r.id));
    const line = alphaOf(engine.line);
    const paint = alphaOf(engine.paint);
    const n = ANALYSIS * ANALYSIS;

    const shape = new Uint8Array(n);
    let interior = 0;
    for (let i = 0; i < n; i++) {
      const inside = map.labels[i] !== 0 && !exterior.has(map.labels[i]!);
      if (inside) interior++;
      if (inside || line[i * 4 + 3]! > 30) shape[i] = 1;
    }

    const lineMask = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (line[i * 4 + 3]! > 30) lineMask[i] = 1;
    const closed = closedBody(lineMask, 24);
    let lineCount = 0;
    for (let i = 0; i < n; i++) lineCount += lineMask[i]!;
    // 틈을 막았을 때 몸이 훨씬 커지면, 덜 닫힌 그림으로 보고 그 안을 채웁니다.
    if (closed.area - lineCount > interior * 1.4 + n * 0.02) {
      for (let i = 0; i < n; i++) if (closed.body[i]) shape[i] = 1;
      interior = closed.area - lineCount;
    }

    let shapeCanvas = maskCanvas(shape);
    // 닫힌 모양이 거의 없으면 칠한 곳 전체를, 있으면 모양 가까이의 칠만 몸으로 봅니다.
    const open = interior < n * 0.015;
    const near = open ? null : alphaOf(dilate(shapeCanvas, 10));
    for (let i = 0; i < n; i++) {
      if (paint[i * 4 + 3]! > 30 && (!near || near[i * 4 + 3]! > 128)) shape[i] = 1;
    }
    shapeCanvas = maskCanvas(shape);

    const halo = dilate(shapeCanvas, 9);
    const data = alphaOf(halo);
    let x0 = ANALYSIS;
    let y0 = ANALYSIS;
    let x1 = 0;
    let y1 = 0;
    for (let y = 0; y < ANALYSIS; y++) {
      for (let x = 0; x < ANALYSIS; x++) {
        if (data[(y * ANALYSIS + x) * 4 + 3]! > 20) {
          x0 = Math.min(x0, x);
          y0 = Math.min(y0, y);
          x1 = Math.max(x1, x);
          y1 = Math.max(y1, y);
        }
      }
    }
    if (x1 <= x0 || y1 <= y0) [x0, y0, x1, y1] = [0, 0, ANALYSIS - 1, ANALYSIS - 1];
    const pad = 4;
    x0 = Math.max(0, x0 - pad);
    y0 = Math.max(0, y0 - pad);
    const bw = Math.min(ANALYSIS, x1 + pad) - x0;
    const bh = Math.min(ANALYSIS, y1 + pad) - y0;

    const k = OUT / Math.max(bw, bh);
    const sprite = makeCanvas(Math.round(bw * k), Math.round(bh * k));
    const g = sprite.getContext('2d')!;
    const place = (ctx: CanvasRenderingContext2D, src: CanvasImageSource, srcSize: number) => {
      const f = srcSize / ANALYSIS;
      ctx.drawImage(src, x0 * f, y0 * f, bw * f, bh * f, 0, 0, sprite.width, sprite.height);
    };

    const tinted = (src: HTMLCanvasElement, color: string) => {
      const c = makeCanvas(ANALYSIS);
      const t = c.getContext('2d')!;
      t.drawImage(src, 0, 0);
      t.globalCompositeOperation = 'source-in';
      t.fillStyle = color;
      t.fillRect(0, 0, ANALYSIS, ANALYSIS);
      return c;
    };

    // 옅은 외곽선 → 흰 스티커 테두리 → 색칠 → 선
    place(g, tinted(dilate(halo, 2), 'rgba(61,51,86,0.35)'), ANALYSIS);
    place(g, tinted(halo, '#ffffff'), ANALYSIS);

    const body = makeCanvas(sprite.width, sprite.height);
    const b = body.getContext('2d')!;
    place(b, engine.paint, engine.px);
    b.globalCompositeOperation = 'destination-in';
    place(b, shapeCanvas, ANALYSIS);
    g.drawImage(body, 0, 0);
    place(g, engine.line, engine.px);

    const toA = ANALYSIS / LOGICAL;
    return {
      sprite,
      toSprite: ([x, y]) => [(x * toA - x0) / bw, (y * toA - y0) / bh],
      toLogical: ([u, v]) => [(u * bw + x0) / toA, (v * bh + y0) / toA],
    };
  },
};

/** 눈 주변의 색을 골라, 깜빡일 때 원래 눈을 자연스럽게 덮습니다. */
export function sampleSkin(sprite: HTMLCanvasElement, eye: Pt, r: number): string {
  const g = sprite.getContext('2d', { willReadFrequently: true })!;
  const cx = eye[0] * sprite.width;
  const cy = eye[1] * sprite.height;
  const radius = r * sprite.width * 1.7;
  const count = new Map<string, { n: number; rgb: [number, number, number] }>();
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const x = Math.round(cx + Math.cos(a) * radius);
    const y = Math.round(cy + Math.sin(a) * radius);
    if (x < 0 || y < 0 || x >= sprite.width || y >= sprite.height) continue;
    const [R, G, B, A] = g.getImageData(x, y, 1, 1).data as unknown as number[];
    // 투명한 곳과 검은 선은 제외
    if (A! < 200 || R! + G! + B! < 260) continue;
    const key = `${R! >> 4},${G! >> 4},${B! >> 4}`;
    const e = count.get(key) ?? { n: 0, rgb: [R!, G!, B!] };
    e.n++;
    count.set(key, e);
  }
  const best = [...count.values()].sort((a, b) => b.n - a.n)[0];
  return best ? `rgb(${best.rgb.join(',')})` : '#ffffff';
}

export function buildFace(sprite: HTMLCanvasElement, left: Pt, right: Pt, r: number, style: FaceSpec['style']): FaceSpec {
  return { left, right, r, style, skin: [sampleSkin(sprite, left, r), sampleSkin(sprite, right, r)] };
}
