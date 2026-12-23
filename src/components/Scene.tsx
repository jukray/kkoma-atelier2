// 모험과 동화책의 배경. 모두 SVG라 오프라인에서도 선명합니다.
import type { WorldId } from '../content/worlds';
import { INK } from '../content/palettes';

const wave = (y: number) => `M0 ${y}q50 -18 100 0t100 0t100 0t100 0V600H0z`;

export function Scene({ world, spot, night }: { world: WorldId; spot: number; night?: boolean }) {
  return (
    <svg className="scene" viewBox="0 0 400 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {world === 'sea' && (
        <>
          <rect width="400" height="600" fill={['#a8e4f2', '#7fd0e8', '#4f8fc4'][spot]} />
          <path d="M40 0L0 380h50zM190 0l-40 420h90zM350 0l-30 360h70z" fill="#fff" opacity=".18" />
          <path d={wave(470)} fill="#f6dca6" stroke={INK} strokeWidth="3" />
          {[[40, '#ff7a8a', 1], [330, '#ffac5c', 0.8], [110 + spot * 70, '#b78cf0', 0.6]].map(([x, c, k], i) => (
            <path key={i} className="sway" transform={`translate(${x} 500) scale(${k})`} d="M0 0q-6-50-34-70M0 0q2-70-6-110M0 0q10-46 36-66M-4-60q-16-6-18-26M0-70q18-10 18-30" fill="none" stroke={c as string} strokeWidth="16" strokeLinecap="round" />
          ))}
          {spot === 2 && <path d="M0 0h400v120q-40 70-70 0-30 40-60 0-40 90-90 0-30 50-70 0-50 60-110 0z" fill="#35557f" />}
          {[[60, 0], [200, 3], [320, 1.5], [150, 5]].map(([x, d], i) => <circle key={i} className="rise-bubble" style={{ animationDelay: `${d}s` }} cx={x} cy="500" r={6 + i * 2} fill="none" stroke="#fff" strokeWidth="3" />)}
          <g className="swim"><path d="M0 170q22-20 46 0-24 20-46 0zM0 170l-18-12v24z" fill="#ffd23f" stroke={INK} strokeWidth="2" /></g>
        </>
      )}
      {world === 'space' && (
        <>
          <rect width="400" height="600" fill={['#3a3470', '#221e4d', '#4a2f63'][spot]} />
          {Array.from({ length: 34 }, (_, i) => <circle key={i} className={i % 3 === 0 ? 'blink' : ''} style={{ animationDelay: `${(i % 7) * 0.4}s` }} cx={(i * 97) % 400} cy={(i * 61) % 430} r={1.5 + (i % 3)} fill="#fff" />)}
          <circle cx={[330, 80, 310][spot]} cy="110" r="42" fill={['#ffac5c', '#8ed16f', '#59c3f5'][spot]} stroke={INK} strokeWidth="3" />
          <path d={wave(470)} fill={['#8f89b8', '#5b4f96', '#ff9ec4'][spot]} stroke={INK} strokeWidth="3" />
          {[[70, 520, 22], [300, 545, 30], [200, 505, 12]].map(([x, y, r], i) => <ellipse key={i} cx={x} cy={y} rx={r} ry={r! * 0.45} fill="#000" opacity=".14" />)}
        </>
      )}
      {world === 'park' && (
        <>
          <rect width="400" height="600" fill="#c6e6ff" />
          <circle cx="330" cy="90" r="34" fill="#ffd95a" />
          <g className="cloudmove" fill="#fff"><ellipse cx="80" cy="110" rx="46" ry="18" /><circle cx="70" cy="98" r="22" /></g>
          <path d="M-20 440q120-110 250-10t200-30V600H-20z" fill="#a9e0a0" />
          <path d={wave(480)} fill={spot === 2 ? '#f6dca6' : '#8ed16f'} stroke={INK} strokeWidth="3" />
          {[40, 350].map((x) => <g key={x} stroke={INK} strokeWidth="3"><rect x={x - 8} y="370" width="16" height="70" fill="#c98b5a" /><circle cx={x} cy="350" r="40" fill="#5fc27e" /></g>)}
          {[60, 130, 260, 340].map((x, i) => <circle key={x} cx={x} cy={540 + (i % 2) * 24} r="7" fill={i % 2 ? '#ff85b3' : '#fff'} stroke={INK} strokeWidth="2" />)}
        </>
      )}
      {night && <rect width="400" height="600" fill="#1d1846" opacity=".45" />}
    </svg>
  );
}
