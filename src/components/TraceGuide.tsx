// 따라 그리기 가이드: 반투명 밑그림 + 그려지는 순서 애니메이션.
import { useEffect, useMemo, useRef } from 'react';
import { pathD } from '../content/paths';
import type { Template } from '../content/templates';
import type { Pt } from '../domain/types';

const SPEED = 430; // 논리 좌표/초
const GAP = 110; // 획 사이 쉬는 거리

interface Props {
  template: Template;
  step: number;
  playing: boolean;
  loop: boolean;
  /** 0: 안 보임, 1~3: 진하기 */
  strength: number;
  /** 값이 바뀌면 처음부터 다시 재생 */
  replayKey: number;
  onStepEnd: () => void;
}

function measure(pts: Pt[]) {
  const acc = [0];
  for (let i = 1; i < pts.length; i++) acc.push(acc[i - 1]! + Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]));
  return acc;
}

export function TraceGuide({ template, step, playing, loop, strength, replayKey, onStepEnd }: Props) {
  const strokes = template.steps[step]!.strokes;
  const metas = useMemo(() => {
    let start = 0;
    return strokes.map((pts) => {
      const acc = measure(pts);
      const len = acc[acc.length - 1]!;
      const m = { pts, acc, len, start };
      start += len + GAP;
      return m;
    });
  }, [strokes]);
  const total = metas.length ? metas[metas.length - 1]!.start + metas[metas.length - 1]!.len : 0;

  const paths = useRef<(SVGPathElement | null)[]>([]);
  const tip = useRef<SVGGElement>(null);
  const dist = useRef(0);
  const endRef = useRef(onStepEnd);
  endRef.current = onStepEnd;

  useEffect(() => {
    dist.current = 0;
  }, [metas, replayKey]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let rest = 0;
    let ended = false;
    const paint = () => {
      let pen: Pt | null = null;
      metas.forEach((m, i) => {
        const el = paths.current[i];
        if (!el) return;
        const v = Math.max(0, Math.min(m.len, dist.current - m.start));
        el.style.strokeDasharray = `${m.len} ${m.len + 50}`;
        el.style.strokeDashoffset = String(m.len - v);
        el.style.visibility = v > 0 ? 'visible' : 'hidden';
        if (v > 0 && v < m.len) {
          const j = Math.max(1, m.acc.findIndex((a) => a >= v));
          const f = (v - m.acc[j - 1]!) / (m.acc[j]! - m.acc[j - 1]! || 1);
          const a = m.pts[j - 1]!;
          const b = m.pts[j]!;
          pen = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        }
      });
      const p = pen as Pt | null;
      if (tip.current) {
        tip.current.style.display = p ? '' : 'none';
        if (p) tip.current.setAttribute('transform', `translate(${p[0]} ${p[1]})`);
      }
    };
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (playing) {
        if (dist.current < total) {
          dist.current += dt * SPEED;
          ended = false;
        } else {
          if (!ended) {
            ended = true;
            rest = 0;
            endRef.current();
          }
          rest += dt;
          if (loop && rest > 1.4) dist.current = 0;
        }
      }
      paint();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [metas, total, playing, loop, replayKey]);

  if (strength === 0) return null;
  const alpha = [0, 0.22, 0.42, 0.68][strength]!;

  return (
    <svg className="guide" viewBox="0 0 1000 1000" aria-hidden="true" data-testid="trace-guide">
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g stroke="#8d86a3" strokeWidth={10} opacity={alpha * 0.8}>
          {template.steps.slice(0, step).flatMap((s) => s.strokes).map((p, i) => <path key={i} d={pathD(p)} />)}
        </g>
        <g stroke="#3f6fe0" strokeWidth={16} opacity={alpha} strokeDasharray="4 30">
          {strokes.map((p, i) => <path key={i} d={pathD(p)} />)}
        </g>
        <g stroke="#ff6f61" strokeWidth={14} opacity={Math.min(0.85, alpha + 0.15)}>
          {metas.map((m, i) => (
            <path key={`${step}-${i}`} ref={(el: SVGPathElement | null) => { paths.current[i] = el; }} d={pathD(m.pts)} style={{ visibility: 'hidden' }} />
          ))}
        </g>
      </g>
      <g ref={tip} style={{ display: 'none' }}>
        <circle r={16} fill="#ff6f61" opacity={0.9} />
        <g transform="rotate(40)">
          <path d="M0 0l-22 -44v-108h44v108z" fill="#ffd23f" stroke="#3d3356" strokeWidth={7} strokeLinejoin="round" />
          <path d="M-22 -44h44M-22 -122h44" stroke="#3d3356" strokeWidth={7} />
        </g>
      </g>
    </svg>
  );
}

/** 아이가 가이드를 얼마나 따라 그렸는지 (단계별 0~1) */
export function coverage(template: Template, strokes: number[][]): number[] {
  const cell = 34;
  const grid = new Map<string, [number, number][]>();
  for (const s of strokes) {
    for (let i = 0; i + 1 < s.length; i += 2) {
      const x = s[i]!;
      const y = s[i + 1]!;
      // 점 사이도 채워 빠르게 그은 선을 놓치지 않습니다.
      const px = i ? s[i - 2]! : x;
      const py = i ? s[i - 1]! : y;
      const n = Math.max(1, Math.ceil(Math.hypot(x - px, y - py) / 20));
      for (let j = 1; j <= n; j++) {
        const q: [number, number] = [px + ((x - px) * j) / n, py + ((y - py) * j) / n];
        const key = `${(q[0] / cell) | 0},${(q[1] / cell) | 0}`;
        let list = grid.get(key);
        if (!list) grid.set(key, (list = []));
        list.push(q);
      }
    }
  }
  const near = ([x, y]: Pt) => {
    const gx = (x / cell) | 0;
    const gy = (y / cell) | 0;
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++)
        for (const q of grid.get(`${gx + dx},${gy + dy}`) ?? []) if (Math.hypot(q[0] - x, q[1] - y) <= cell) return true;
    return false;
  };
  return template.steps.map((st) => {
    let total = 0;
    let hit = 0;
    for (const s of st.strokes) {
      for (let i = 0; i < s.length; i += 2) {
        total++;
        if (near(s[i]!)) hit++;
      }
    }
    return total ? hit / total : 0;
  });
}
