// 드로잉 엔진. React와 무관하게 캔버스 세 장(색칠 / 그리는 중 / 선)을 관리합니다.
import { LOGICAL, type BrushTool, type FillSpec, type LayerId, type Op, type StrokeOp } from '../domain/types';
import { StrokeRenderer, makeCanvas, release, renderStroke, rng, toolOpacity } from './brushes';
import { ANALYSIS, findGapBridges, labelAt, labelRegions, type RegionMap } from './regions';

interface Patch {
  x: number;
  y: number;
  canvas: HTMLCanvasElement;
}

/** 되돌리기 조각의 총 면적 한도 (캔버스 몇 장 분량) */
const PATCH_BUDGET = 8;

export interface StrokeSettings {
  tool: BrushTool;
  color: string;
  size: number;
  opacity: number;
  protect: boolean;
}

export class DrawingEngine {
  readonly line: HTMLCanvasElement;
  readonly paint: HTMLCanvasElement;
  readonly live: HTMLCanvasElement;
  private readonly s: number;

  lineOps: Op[] = [];
  paintOps: Op[] = [];
  /** 아이가 그린 선이면 작은 틈을 메워 영역을 만듭니다. */
  bridgeGaps = true;
  onChange?: () => void;

  private redoStack: Op[] = [];
  private patches = new Map<Op, Patch>();
  private regionCache: RegionMap | null = null;
  private masks = new Map<number, HTMLCanvasElement>();
  private current: {
    op: StrokeOp;
    renderer: StrokeRenderer;
    mask: HTMLCanvasElement | null;
    before: HTMLCanvasElement | null;
    box: [number, number, number, number];
  } | null = null;

  constructor(readonly px: number, public layer: LayerId = 'line') {
    this.line = makeCanvas(px);
    this.paint = makeCanvas(px);
    this.live = makeCanvas(px);
    this.s = px / LOGICAL;
  }

  private get ops() {
    return this.layer === 'line' ? this.lineOps : this.paintOps;
  }
  private canvasOf(layer: LayerId) {
    return layer === 'line' ? this.line : this.paint;
  }
  get canUndo() { return this.ops.length > 0; }
  get canRedo() { return this.redoStack.length > 0; }
  get drawing() { return this.current !== null; }

  load(lineOps: Op[], paintOps: Op[]) {
    this.lineOps = [...lineOps];
    this.paintOps = [...paintOps];
    this.redoStack = [];
    this.dropPatches();
    this.rebuild('line');
    this.rebuild('paint');
    this.onChange?.();
  }

  // ── 영역 ─────────────────────────────────────────────

  regions(): RegionMap {
    if (this.regionCache) return this.regionCache;
    const a = makeCanvas(ANALYSIS);
    const g = a.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(this.line, 0, 0, ANALYSIS, ANALYSIS);
    if (this.bridgeGaps) {
      const k = ANALYSIS / LOGICAL;
      const strokes = this.lineOps
        .filter((o): o is StrokeOp => o.kind === 'stroke' && o.tool !== 'eraser')
        .map((o) => o.points);
      g.strokeStyle = '#000';
      g.lineWidth = 3;
      g.lineCap = 'round';
      g.beginPath();
      for (const [x1, y1, x2, y2] of findGapBridges(strokes, 55)) {
        g.moveTo(x1 * k, y1 * k);
        g.lineTo(x2 * k, y2 * k);
      }
      g.stroke();
    }
    const data = g.getImageData(0, 0, ANALYSIS, ANALYSIS).data;
    const barrier = new Uint8Array(ANALYSIS * ANALYSIS);
    for (let i = 0; i < barrier.length; i++) barrier[i] = data[i * 4 + 3]! > 60 ? 1 : 0;
    this.regionCache = labelRegions(barrier, ANALYSIS, ANALYSIS);
    this.masks.clear();
    return this.regionCache;
  }

  regionAt(x: number, y: number): number {
    const k = ANALYSIS / LOGICAL;
    return labelAt(this.regions(), x * k, y * k);
  }

  private mask(id: number): HTMLCanvasElement {
    let m = this.masks.get(id);
    if (m) return m;
    const map = this.regions();
    m = makeCanvas(map.w, map.h);
    const g = m.getContext('2d')!;
    const img = g.createImageData(map.w, map.h);
    for (let i = 0; i < map.labels.length; i++) if (map.labels[i] === id) img.data[i * 4 + 3] = 255;
    g.putImageData(img, 0, 0);
    if (this.masks.size > 16) this.masks.clear();
    this.masks.set(id, m);
    return m;
  }

  /** 해당 영역의 대표점에 색이 있는지 */
  isPainted(x: number, y: number): boolean {
    const d = this.paint.getContext('2d')!.getImageData(Math.round(x * this.s), Math.round(y * this.s), 1, 1).data;
    return d[3]! > 20;
  }

  // ── 획 ───────────────────────────────────────────────

  begin(x: number, y: number, settings: StrokeSettings) {
    if (this.current) this.cancel();
    const protect = settings.protect && this.layer === 'paint' && settings.tool !== 'eraser';
    const op: StrokeOp = {
      kind: 'stroke',
      tool: settings.tool,
      color: settings.color,
      size: settings.size,
      opacity: settings.opacity,
      seed: (Math.random() * 1e9) | 0,
      points: [],
      protect,
    };
    const erasing = op.tool === 'eraser';
    const target = erasing ? this.canvasOf(this.layer) : this.live;
    let before: HTMLCanvasElement | null = null;
    if (erasing) {
      before = makeCanvas(this.px);
      before.getContext('2d')!.drawImage(target, 0, 0);
    }
    const mask = protect ? this.mask(this.regionAt(x, y)) : null;
    this.live.style.opacity = String(toolOpacity(op.tool, op.opacity));
    this.live.style.zIndex = this.layer === 'line' ? '3' : '1';
    this.current = {
      op,
      renderer: new StrokeRenderer(target.getContext('2d')!, op, this.s),
      mask,
      before,
      box: [x, y, x, y],
    };
    this.addPoint(x, y);
    this.clip();
  }

  move(points: [number, number][]) {
    if (!this.current) return;
    for (const [x, y] of points) this.addPoint(x, y);
    this.clip();
  }

  private addPoint(x: number, y: number) {
    const c = this.current!;
    const p = c.op.points;
    const rx = Math.round(x * 10) / 10;
    const ry = Math.round(y * 10) / 10;
    if (p.length && Math.hypot(rx - p[p.length - 2]!, ry - p[p.length - 1]!) < 1.5) return;
    p.push(rx, ry);
    c.renderer.add(rx, ry);
    c.box = [Math.min(c.box[0], rx), Math.min(c.box[1], ry), Math.max(c.box[2], rx), Math.max(c.box[3], ry)];
  }

  private clip() {
    const c = this.current;
    if (!c?.mask) return;
    const g = this.live.getContext('2d')!;
    g.save();
    g.globalCompositeOperation = 'destination-in';
    g.drawImage(c.mask, 0, 0, this.px, this.px);
    g.restore();
  }

  end(): boolean {
    const c = this.current;
    if (!c) return false;
    c.renderer.finish();
    this.clip();
    const { op, before } = c;
    const rect = this.rectFor(c.box, op.size);
    const layerCanvas = this.canvasOf(this.layer);
    if (op.tool === 'eraser') {
      this.patches.set(op, this.crop(before!, rect));
      release(before!);
    } else {
      this.patches.set(op, this.crop(layerCanvas, rect));
      this.commitLive(layerCanvas, toolOpacity(op.tool, op.opacity));
    }
    this.current = null;
    this.push(op);
    return true;
  }

  cancel() {
    const c = this.current;
    if (!c) return;
    if (c.before) {
      const g = this.canvasOf(this.layer).getContext('2d')!;
      g.clearRect(0, 0, this.px, this.px);
      g.drawImage(c.before, 0, 0);
    }
    this.clearLive();
    this.current = null;
  }

  private commitLive(target: HTMLCanvasElement, alpha: number) {
    const g = target.getContext('2d')!;
    g.save();
    g.globalAlpha = alpha;
    g.drawImage(this.live, 0, 0);
    g.restore();
    this.clearLive();
  }
  private clearLive() {
    this.live.getContext('2d')!.clearRect(0, 0, this.px, this.px);
  }

  // ── 채우기 / 지우기 ──────────────────────────────────

  fill(x: number, y: number, color: string, opacity: number, sparkle = false) {
    this.apply({ kind: 'fill', x, y, color, opacity, sparkle, seed: (Math.random() * 1e9) | 0 });
  }

  autoFill(fills: FillSpec[], sparkle: boolean) {
    if (fills.length) this.apply({ kind: 'autofill', fills, sparkle, seed: (Math.random() * 1e9) | 0 });
  }

  clearLayer() {
    if (this.ops.length && this.ops[this.ops.length - 1]!.kind !== 'clear') this.apply({ kind: 'clear' });
  }

  private apply(op: Op) {
    const target = this.canvasOf(this.layer);
    this.patches.set(op, this.crop(target, [0, 0, this.px, this.px]));
    this.paintOp(this.layer, op);
    this.push(op);
  }

  private push(op: Op) {
    this.ops.push(op);
    this.redoStack = [];
    this.trimPatches();
    if (this.layer === 'line') this.regionCache = null;
    this.onChange?.();
  }

  /** 오래된 복원 조각은 버리고, 필요하면 처음부터 다시 그립니다. */
  private trimPatches() {
    let area = 0;
    for (const p of this.patches.values()) area += p.canvas.width * p.canvas.height;
    for (const [op, p] of this.patches) {
      if (area <= PATCH_BUDGET * this.px * this.px) break;
      area -= p.canvas.width * p.canvas.height;
      release(p.canvas);
      this.patches.delete(op);
    }
  }
  private dropPatches() {
    for (const p of this.patches.values()) release(p.canvas);
    this.patches.clear();
  }

  /** 화면을 떠날 때 캔버스 메모리를 반납합니다. */
  dispose() {
    this.onChange = undefined;
    this.dropPatches();
    [this.line, this.paint, this.live, ...this.masks.values()].forEach(release);
    this.masks.clear();
    this.regionCache = null;
  }

  private paintOp(layer: LayerId, op: Op) {
    const target = this.canvasOf(layer);
    const g = target.getContext('2d')!;
    if (op.kind === 'clear') {
      g.clearRect(0, 0, this.px, this.px);
    } else if (op.kind === 'fill') {
      this.fillRegion(g, op.x, op.y, op.color, op.opacity, op.sparkle, op.seed);
    } else if (op.kind === 'autofill') {
      op.fills.forEach((f, i) => this.fillRegion(g, f.x, f.y, f.color, 1, op.sparkle, op.seed + i));
    } else if (op.tool === 'eraser') {
      renderStroke(g, op, op.points, this.s);
    } else {
      const lg = this.live.getContext('2d')!;
      this.clearLive();
      renderStroke(lg, op, op.points, this.s);
      if (op.protect && layer === 'paint') {
        lg.save();
        lg.globalCompositeOperation = 'destination-in';
        lg.drawImage(this.mask(this.regionAt(op.points[0]!, op.points[1]!)), 0, 0, this.px, this.px);
        lg.restore();
      }
      this.commitLive(target, toolOpacity(op.tool, op.opacity));
    }
  }

  private fillRegion(
    g: CanvasRenderingContext2D, x: number, y: number,
    color: string, opacity: number, sparkle: boolean, seed: number,
  ) {
    const tmp = makeCanvas(this.px);
    const t = tmp.getContext('2d')!;
    t.drawImage(this.mask(this.regionAt(x, y)), 0, 0, this.px, this.px);
    t.globalCompositeOperation = 'source-in';
    t.fillStyle = color;
    t.fillRect(0, 0, this.px, this.px);
    if (sparkle) {
      t.globalCompositeOperation = 'source-atop';
      const r = rng(seed);
      t.fillStyle = '#fff';
      for (let i = 0; i < 700; i++) {
        const cx = r() * this.px;
        const cy = r() * this.px;
        const rad = (2 + r() * r() * 9) * this.s;
        t.globalAlpha = 0.45 + r() * 0.5;
        t.beginPath();
        t.moveTo(cx, cy - rad * 1.8);
        t.quadraticCurveTo(cx, cy, cx + rad * 1.8, cy);
        t.quadraticCurveTo(cx, cy, cx, cy + rad * 1.8);
        t.quadraticCurveTo(cx, cy, cx - rad * 1.8, cy);
        t.quadraticCurveTo(cx, cy, cx, cy - rad * 1.8);
        t.fill();
      }
    }
    g.save();
    g.globalAlpha = opacity;
    g.drawImage(tmp, 0, 0);
    g.restore();
    release(tmp);
  }

  // ── 실행 취소 ────────────────────────────────────────

  undo() {
    if (this.current) return;
    const op = this.ops.pop();
    if (!op) return;
    this.redoStack.push(op);
    const patch = this.patches.get(op);
    if (patch) {
      this.patches.delete(op);
      const g = this.canvasOf(this.layer).getContext('2d')!;
      g.clearRect(patch.x, patch.y, patch.canvas.width, patch.canvas.height);
      g.drawImage(patch.canvas, patch.x, patch.y);
      release(patch.canvas);
    } else {
      this.rebuild(this.layer);
    }
    if (this.layer === 'line') this.regionCache = null;
    this.onChange?.();
  }

  redo() {
    if (this.current) return;
    const op = this.redoStack.pop();
    if (!op) return;
    this.patches.set(op, this.crop(this.canvasOf(this.layer), [0, 0, this.px, this.px]));
    this.paintOp(this.layer, op);
    this.ops.push(op);
    if (this.layer === 'line') this.regionCache = null;
    this.onChange?.();
  }

  private rebuild(layer: LayerId) {
    const c = this.canvasOf(layer);
    c.getContext('2d')!.clearRect(0, 0, this.px, this.px);
    if (layer === 'line') this.regionCache = null;
    for (const op of layer === 'line' ? this.lineOps : this.paintOps) this.paintOp(layer, op);
  }

  private rectFor(box: [number, number, number, number], size: number): [number, number, number, number] {
    const pad = size * 0.8 + 6;
    const x = Math.max(0, Math.floor((box[0] - pad) * this.s));
    const y = Math.max(0, Math.floor((box[1] - pad) * this.s));
    const x2 = Math.min(this.px, Math.ceil((box[2] + pad) * this.s));
    const y2 = Math.min(this.px, Math.ceil((box[3] + pad) * this.s));
    return [x, y, Math.max(1, x2 - x), Math.max(1, y2 - y)];
  }

  private crop(src: HTMLCanvasElement, [x, y, w, h]: [number, number, number, number]): Patch {
    const canvas = makeCanvas(w, h);
    canvas.getContext('2d')!.drawImage(src, x, y, w, h, 0, 0, w, h);
    return { x, y, canvas };
  }

  // ── 결과물 ───────────────────────────────────────────

  composite(size: number, background: string | null = '#ffffff'): HTMLCanvasElement {
    const out = makeCanvas(size);
    const g = out.getContext('2d')!;
    if (background) {
      g.fillStyle = background;
      g.fillRect(0, 0, size, size);
    }
    g.drawImage(this.paint, 0, 0, size, size);
    g.drawImage(this.line, 0, 0, size, size);
    return out;
  }

  get empty() {
    const has = (ops: Op[]) => {
      let n = 0;
      for (const o of ops) n = o.kind === 'clear' ? 0 : n + 1;
      return n === 0;
    };
    return has(this.lineOps) && has(this.paintOps);
  }
}
