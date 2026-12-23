// 도구별 질감. 같은 획 데이터(점 + 시드)는 항상 같은 모양이 됩니다.
import type { BrushTool } from '../domain/types';

export function rng(seed: number) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeCanvas(w: number, h = w): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

/** iOS Safari는 캔버스 메모리 한도가 있어, 다 쓴 캔버스는 바로 비웁니다. */
export function release(c: HTMLCanvasElement) {
  c.width = 0;
  c.height = 0;
}

const grainCache = new Map<string, HTMLCanvasElement>();
function crayonGrain(color: string): HTMLCanvasElement {
  let c = grainCache.get(color);
  if (c) return c;
  c = makeCanvas(96);
  const g = c.getContext('2d')!;
  const r = rng(7);
  g.fillStyle = color;
  for (let y = 0; y < 96; y += 3) {
    for (let x = 0; x < 96; x += 3) {
      // 0 또는 불투명: 겹쳐 그려도 종이 결이 유지됩니다.
      if (r() < 0.76) g.fillRect(x, y, 3, 3);
    }
  }
  if (grainCache.size > 40) grainCache.clear();
  grainCache.set(color, c);
  return c;
}

function bristleStamp(color: string, d: number, seed: number): HTMLCanvasElement {
  const size = Math.max(4, Math.ceil(d));
  const c = makeCanvas(size);
  const g = c.getContext('2d')!;
  const r = rng(seed);
  const R = size / 2;
  const dot = (x: number, y: number, rad: number, a: number) => {
    const grd = g.createRadialGradient(x, y, 0, x, y, rad);
    grd.addColorStop(0, '#000');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.globalAlpha = a;
    g.fillStyle = grd;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  };
  dot(R, R, R * 0.8, 0.22);
  for (let i = 0; i < 22; i++) {
    const ang = r() * Math.PI * 2;
    const dist = Math.sqrt(r()) * R * 0.82;
    dot(R + Math.cos(ang) * dist, R + Math.sin(ang) * dist, R * 0.17, 0.3);
  }
  g.globalAlpha = 1;
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, size, size);
  return c;
}

export interface BrushStyle {
  tool: BrushTool;
  color: string;
  size: number;
  seed: number;
}

/** 점을 하나씩 받아 부드러운 곡선으로 그립니다. */
export class StrokeRenderer {
  private pts: [number, number][] = [];
  private random: () => number;
  private stamp?: HTMLCanvasElement;
  private carry = 0;
  private pattern?: CanvasPattern;
  private drawn = false;

  constructor(
    private ctx: CanvasRenderingContext2D,
    private style: BrushStyle,
    private scale: number,
  ) {
    this.random = rng(style.seed);
    if (style.tool === 'brush') this.stamp = bristleStamp(style.color, style.size * scale, style.seed);
    if (style.tool === 'crayon') this.pattern = ctx.createPattern(crayonGrain(style.color), 'repeat')!;
  }

  add(x: number, y: number) {
    const p: [number, number] = [x * this.scale, y * this.scale];
    const n = this.pts.length;
    this.pts.push(p);
    if (n === 0) return;
    const b = this.pts[n - 1]!;
    const mid: [number, number] = [(b[0] + p[0]) / 2, (b[1] + p[1]) / 2];
    if (n === 1) this.segment(b, [(b[0] + mid[0]) / 2, (b[1] + mid[1]) / 2], mid);
    else {
      const a = this.pts[n - 2]!;
      this.segment([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], b, mid);
    }
    this.drawn = true;
  }

  finish() {
    const n = this.pts.length;
    if (n === 0) return;
    const last = this.pts[n - 1]!;
    if (!this.drawn) {
      this.segment(last, last, [last[0] + 0.01, last[1]]);
      return;
    }
    const b = this.pts[n - 2]!;
    const mid: [number, number] = [(b[0] + last[0]) / 2, (b[1] + last[1]) / 2];
    this.segment(mid, [(mid[0] + last[0]) / 2, (mid[1] + last[1]) / 2], last);
  }

  private segment(from: [number, number], ctrl: [number, number], to: [number, number]) {
    const g = this.ctx;
    const { tool, color, size } = this.style;
    const w = size * this.scale;
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    if (tool === 'brush') {
      this.stampAlong(from, ctrl, to, Math.max(1.5, w * 0.09));
      g.restore();
      return;
    }
    if (tool === 'eraser') {
      g.globalCompositeOperation = 'destination-out';
      g.strokeStyle = '#000';
      g.lineWidth = w;
    } else if (tool === 'crayon') {
      g.strokeStyle = this.pattern!;
      g.lineWidth = w * 1.1;
    } else {
      g.strokeStyle = color;
      g.lineWidth = tool === 'pencil' ? Math.max(1.5, w * 0.5) : w;
    }
    g.beginPath();
    g.moveTo(from[0], from[1]);
    g.quadraticCurveTo(ctrl[0], ctrl[1], to[0], to[1]);
    g.stroke();
    if (tool === 'pencil') this.grain(from, to, g.lineWidth);
    g.restore();
  }

  /** 연필 결: 선 안쪽을 살짝 비워 흑연 느낌을 냅니다. */
  private grain(from: [number, number], to: [number, number], width: number) {
    const g = this.ctx;
    const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
    const count = Math.ceil((len * width) / 14);
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = 'rgba(0,0,0,0.55)';
    for (let i = 0; i < count; i++) {
      const t = this.random();
      const x = from[0] + (to[0] - from[0]) * t + (this.random() - 0.5) * width;
      const y = from[1] + (to[1] - from[1]) * t + (this.random() - 0.5) * width;
      g.fillRect(x, y, 1.6, 1.6);
    }
  }

  private stampAlong(from: [number, number], ctrl: [number, number], to: [number, number], spacing: number) {
    const stamp = this.stamp!;
    const half = stamp.width / 2;
    const approx = Math.hypot(ctrl[0] - from[0], ctrl[1] - from[1]) + Math.hypot(to[0] - ctrl[0], to[1] - ctrl[1]);
    if (approx < 0.05) {
      this.ctx.drawImage(stamp, to[0] - half, to[1] - half);
      return;
    }
    let dist = this.carry;
    while (dist < approx) {
      const t = dist / approx;
      const u = 1 - t;
      const x = u * u * from[0] + 2 * u * t * ctrl[0] + t * t * to[0];
      const y = u * u * from[1] + 2 * u * t * ctrl[1] + t * t * to[1];
      this.ctx.drawImage(stamp, x - half, y - half);
      dist += spacing;
    }
    this.carry = dist - approx;
  }
}

export function renderStroke(ctx: CanvasRenderingContext2D, style: BrushStyle, points: number[], scale: number) {
  const r = new StrokeRenderer(ctx, style, scale);
  for (let i = 0; i + 1 < points.length; i += 2) r.add(points[i]!, points[i + 1]!);
  r.finish();
}

export const toolOpacity = (tool: BrushTool, opacity: number) => (tool === 'pencil' ? opacity * 0.85 : opacity);
