// 터치 캔버스: 한 손가락은 그리기, 두 손가락은 확대·이동.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { LOGICAL, type ToolId } from '../domain/types';
import type { DrawingEngine } from '../drawing/engine';
import { sfx, unlockAudio } from '../services/audio';
import { Btn } from './ui';

export interface ToolSettings {
  tool: ToolId;
  color: string;
  size: number;
  opacity: number;
  protect: boolean;
}

interface Props {
  engine: DrawingEngine;
  settings: ToolSettings;
  overlay?: ReactNode;
  /** 획을 하나 마칠 때 (그림을 그린 점들) */
  onStroke?: (points: number[]) => void;
  onStrokeStart?: () => void;
}

interface View {
  z: number;
  x: number;
  y: number;
}

export function Stage({ engine, settings, overlay, onStroke, onStrokeStart }: Props) {
  const outer = useRef<HTMLDivElement>(null);
  const square = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [side, setSide] = useState(300);
  const [view, setView] = useState<View>({ z: 1, x: 0, y: 0 });
  const pointers = useRef(new Map<number, [number, number]>());
  const pinch = useRef<{ d: number; mx: number; my: number; view: View } | null>(null);
  const bucket = useRef<{ id: number; x: number; y: number } | null>(null);
  const drawId = useRef<number | null>(null);
  const points = useRef<number[]>([]);

  useLayoutEffect(() => {
    const el = outer.current!;
    const measure = () => setSide(Math.max(120, Math.floor(Math.min(el.clientWidth, el.clientHeight))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const host = content.current!;
    engine.paint.className = 'layer';
    engine.live.className = 'layer';
    engine.line.className = 'layer';
    engine.paint.style.zIndex = '0';
    engine.line.style.zIndex = '2';
    host.prepend(engine.paint, engine.live, engine.line);
    return () => {
      engine.cancel();
      engine.paint.remove();
      engine.live.remove();
      engine.line.remove();
    };
  }, [engine]);

  // 아이폰 Safari에서 그리는 중 화면이 밀리거나 확대되지 않게 막습니다.
  useEffect(() => {
    // 그리는 면에만 적용합니다. 바깥에 걸면 확대 버튼의 터치가 눌리지 않습니다.
    const el = square.current!;
    const stop = (e: Event) => e.preventDefault();
    el.addEventListener('touchstart', stop, { passive: false });
    el.addEventListener('touchmove', stop, { passive: false });
    return () => {
      el.removeEventListener('touchstart', stop);
      el.removeEventListener('touchmove', stop);
    };
  }, []);

  const clampView = useCallback(
    (v: View): View => {
      const z = Math.max(1, Math.min(4, v.z));
      const min = side * (1 - z);
      return { z, x: Math.min(0, Math.max(min, v.x)), y: Math.min(0, Math.max(min, v.y)) };
    },
    [side],
  );
  useEffect(() => setView((v) => clampView(v)), [clampView]);

  const toLogical = (cx: number, cy: number): [number, number] => {
    const r = content.current!.getBoundingClientRect();
    return [((cx - r.left) / r.width) * LOGICAL, ((cy - r.top) / r.height) * LOGICAL];
  };
  const local = (cx: number, cy: number): [number, number] => {
    const r = square.current!.getBoundingClientRect();
    return [cx - r.left, cy - r.top];
  };

  const down = (e: React.PointerEvent) => {
    if (e.button > 0) return;
    unlockAudio();
    square.current!.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, local(e.clientX, e.clientY));

    if (pointers.current.size === 2) {
      // 두 번째 손가락: 그리던 획을 취소하고 확대 모드
      engine.cancel();
      drawId.current = null;
      bucket.current = null;
      const [a, b] = [...pointers.current.values()] as [[number, number], [number, number]];
      pinch.current = { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, view };
      return;
    }
    if (pointers.current.size > 2 || pinch.current) return;

    const [x, y] = toLogical(e.clientX, e.clientY);
    onStrokeStart?.();
    if (settings.tool === 'bucket') {
      bucket.current = { id: e.pointerId, x, y };
      return;
    }
    drawId.current = e.pointerId;
    points.current = [x, y];
    engine.begin(x, y, { ...settings, tool: settings.tool });
  };

  const move = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, local(e.clientX, e.clientY));
    const p = pinch.current;
    if (p) {
      if (pointers.current.size < 2) return;
      const [a, b] = [...pointers.current.values()] as [[number, number], [number, number]];
      const z = Math.max(1, Math.min(4, (p.view.z * Math.hypot(a[0] - b[0], a[1] - b[1])) / p.d));
      const cx = (p.mx - p.view.x) / p.view.z;
      const cy = (p.my - p.view.y) / p.view.z;
      setView(clampView({ z, x: (a[0] + b[0]) / 2 - cx * z, y: (a[1] + b[1]) / 2 - cy * z }));
      return;
    }
    if (drawId.current !== e.pointerId) return;
    const native = e.nativeEvent as PointerEvent;
    const events = native.getCoalescedEvents?.() ?? [];
    const pts = (events.length ? events : [native]).map((ev) => toLogical(ev.clientX, ev.clientY));
    for (const [x, y] of pts) points.current.push(x, y);
    engine.move(pts);
  };

  const up = (e: React.PointerEvent) => {
    if (!pointers.current.delete(e.pointerId)) return;
    if (pinch.current) {
      if (pointers.current.size === 0) pinch.current = null;
      return;
    }
    const b = bucket.current;
    if (b && b.id === e.pointerId) {
      bucket.current = null;
      if (e.type === 'pointerup') {
        engine.fill(b.x, b.y, settings.color, settings.opacity);
        sfx('pop');
        onStroke?.([b.x, b.y]);
      }
      return;
    }
    if (drawId.current === e.pointerId) {
      drawId.current = null;
      if (engine.end()) onStroke?.(points.current);
    }
  };

  const zoomBy = (f: number) => {
    setView((v) => {
      const z = Math.max(1, Math.min(4, v.z * f));
      const c = side / 2;
      return clampView({ z, x: c - ((c - v.x) / v.z) * z, y: c - ((c - v.y) / v.z) * z });
    });
  };

  return (
    <div ref={outer} className="stage">
      <div className="paper" style={{ width: side, height: side }}>
        <div ref={square} className="touch" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onContextMenu={(e) => e.preventDefault()}>
          <div ref={content} className="content" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.z})` }}>
            {overlay}
          </div>
        </div>
        <div className="zoom">
          <Btn onClick={() => zoomBy(1.5)} icon="zoomIn" label="크게 보기" size={22} disabled={view.z >= 4} />
          {view.z > 1 && (
            <>
              <Btn onClick={() => zoomBy(1 / 1.5)} icon="zoomOut" label="작게 보기" size={22} />
              <Btn onClick={() => setView({ z: 1, x: 0, y: 0 })} icon="fit" label="전체 보기" size={22} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
