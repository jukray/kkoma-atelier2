// 손으로 하는 놀이: 떠다니는 것 모으기, 모래 파기
import { useRef, useState } from 'react';
import { RULES } from '../domain/difficulty';
import { note, sfx } from '../services/audio';
import type { GameProps } from './index';
import { useLater } from './util';

const TUNE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 1976, 2093];

export function Catch({ world, level, onWin }: GameProps) {
  const total = RULES.catch.total[level];
  const [caught, setCaught] = useState<number[]>([]);
  const later = useLater();
  const tap = (i: number) => {
    if (caught.includes(i)) return;
    note(TUNE[caught.length]!); // 모을수록 소리가 높아집니다.
    const next = [...caught, i];
    setCaught(next);
    if (next.length === total) later(600, onWin);
  };
  return (
    <>
      <div className="catcharea" style={{ background: world.color }}>
        {Array.from({ length: total }, (_, i) =>
          caught.includes(i) ? (
            <span key={i} className="popped" style={{ left: `${8 + ((i * 31) % 76)}%`, top: `${8 + ((i * 47) % 72)}%` }} aria-hidden="true">✨</span>
          ) : (
            <button key={i} type="button" className="floater" aria-label={`${world.treasure.name} 잡기`} style={{ left: `${8 + ((i * 31) % 76)}%`, top: `${8 + ((i * 47) % 72)}%`, animationDelay: `${-i * 0.7}s`, animationDuration: `${RULES.catch.seconds[level]}s` }} onPointerDown={() => tap(i)} onClick={() => tap(i)}>
              {world.treasure.emoji}
            </button>
          ),
        )}
      </div>
      <span className="bar big" role="meter" aria-label="모은 개수" aria-valuenow={caught.length} aria-valuemin={0} aria-valuemax={total}><i style={{ width: `${(caught.length / total) * 100}%` }} /></span>
    </>
  );
}

const CELLS = 36;

export function Dig({ world, level, onWin }: GameProps) {
  const [cleared, setCleared] = useState<ReadonlySet<number>>(new Set());
  const now = useRef(new Set<number>());
  const won = useRef(false);
  const later = useLater();
  const dig = (x: number, y: number) => {
    const cell = (document.elementFromPoint(x, y) as HTMLElement | null)?.dataset.cell;
    if (cell === undefined || now.current.has(+cell)) return;
    if (now.current.size % 3 === 0) sfx('bubble');
    now.current.add(+cell);
    setCleared(new Set(now.current));
    if (now.current.size < CELLS * RULES.dig.clear[level] || won.current) return;
    won.current = true;
    sfx('sparkle');
    later(700, onWin);
  };
  return (
    <div className="digarea" onPointerDown={(e) => { e.currentTarget.releasePointerCapture?.(e.pointerId); dig(e.clientX, e.clientY); }} onPointerMove={(e) => dig(e.clientX, e.clientY)}>
      <span className="prize">🎁{world.treasure.emoji}</span>
      <div className="sand">
        {Array.from({ length: CELLS }, (_, i) => <i key={i} data-cell={i} className={cleared.has(i) || won.current ? 'gone' : ''} />)}
      </div>
    </div>
  );
}
