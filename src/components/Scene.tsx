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
      {world === 'dino' && (
        <>
          <rect width="400" height="600" fill={['#cdeccf', '#ffd9b0', '#e3f2c4'][spot]} />
          <path d="M60 460L190 190h60L380 460z" fill="#b98a72" stroke={INK} strokeWidth="3" />
          <path d="M190 190h60l20 42q-25 22-50 0t-50 0z" fill="#ff7a4d" stroke={INK} strokeWidth="3" />
          {spot === 1 && <g fill="#fff" opacity=".8" className="cloudmove"><circle cx="220" cy="150" r="22" /><circle cx="250" cy="120" r="30" /></g>}
          <path d={wave(470)} fill={spot === 2 ? '#d9b98a' : '#7cc96f'} stroke={INK} strokeWidth="3" />
          {[20, 370].map((x, i) => (
            <g key={x} transform={`translate(${x} 470)`} stroke={INK} strokeWidth="3" fill="#3fae62">
              <path d="M-7 0L-2-230h12L9 0z" fill="#b07a4f" />
              {[-150, -80, -25, 30, 95, 150].map((a) => <path key={a} transform={`translate(4 -230) rotate(${a + i * 10})`} d="M0 0q34-42 100-8-52-6-100 8z" />)}
            </g>
          ))}
        </>
      )}
      {world === 'snow' && (
        <>
          <rect width="400" height="600" fill={['#bfe0fb', '#a9d4f2', '#54639c'][spot]} />
          <path d="M-20 450L90 250l80 130 80-170 170 240z" fill="#e8f3ff" stroke={INK} strokeWidth="3" />
          <path d={wave(460)} fill="#fff" stroke={INK} strokeWidth="3" />
          {spot === 1 && <ellipse cx="200" cy="540" rx="170" ry="40" fill="#c3e8fb" stroke={INK} strokeWidth="3" />}
          {spot === 2 && <g stroke={INK} strokeWidth="3"><path d="M110 470v-100h180v100z" fill="#d99a6c" /><path d="M90 375l110-80 110 80z" fill="#e8735f" /><path d="M180 470v-60h40v60z" fill="#8a5a44" /><path d="M128 395h34v30h-34zM240 395h34v30h-34z" fill="#ffe680" /></g>}
          {Array.from({ length: 30 }, (_, i) => <circle key={i} className="snowfall" style={{ animationDelay: `${-(i % 10) * 0.9}s` }} cx={(i * 83) % 400} cy={(i * 47) % 440} r={2 + (i % 3)} fill="#fff" />)}
        </>
      )}
      {world === 'candy' && (
        <>
          <rect width="400" height="600" fill={['#ffe3ef', '#fff0d6', '#e9dcff'][spot]} />
          {[[50, '#ff85b3'], [350, '#59c3f5'], [200, '#ffd23f']].slice(0, spot === 1 ? 2 : 3).map(([x, c]) => (
            <g key={x} stroke={INK} strokeWidth="3"><path d={`M${Number(x) - 5} 330h10v150h-10z`} fill="#fff" /><circle cx={x as number} cy="310" r="44" fill={c as string} /><path d={`M${x} 310m-26 0a26 26 0 1 1 26 26a15 15 0 1 1 0-30`} fill="none" stroke="#fff" strokeWidth="7" /></g>
          ))}
          {spot === 1 && <g stroke={INK} strokeWidth="3"><path d="M110 460v-90h180v90zM140 370v-70h120v70zM170 300v-55h60v55z" fill="#ffc9da" /><path d="M110 385q22 24 45 0t45 0 45 0 45 0v-15H110zM140 315q20 20 40 0t40 0 40 0v-15H140z" fill="#fff" /><circle cx="200" cy="232" r="14" fill="#ff5a5f" /></g>}
          <path d={wave(470)} fill={['#ffb8d2', '#f6d9a8', '#9b6647'][spot]} stroke={INK} strokeWidth="3" />
          {Array.from({ length: 14 }, (_, i) => <rect key={i} x={(i * 59) % 390} y={505 + (i % 4) * 22} width="14" height="6" rx="3" fill={['#fff', '#ffd23f', '#59c3f5'][i % 3]} />)}
        </>
      )}
      {world === 'sky' && (
        <>
          <rect width="400" height="600" fill={['#bfe3ff', '#d9ecff', '#f6c9e0'][spot]} />
          {spot === 1 && ['#ff7a6b', '#ffb25a', '#ffe066', '#8ed16f', '#59c3f5', '#8a7ce8'].map((c, i) => <path key={c} d={`M${20 + i * 18} 480a${180 - i * 18} ${180 - i * 18} 0 0 1 ${360 - i * 36} 0`} fill="none" stroke={c} strokeWidth="19" />)}
          {[[70, 130, 1], [300, 220, 0.8], [150, 330, 0.6]].map(([x, y, k], i) => <g key={i} transform={`translate(${x} ${y}) scale(${k})`}><g className="drifting" style={{ animationDelay: `${-i * 2}s` }} fill="#fff"><ellipse rx="56" ry="22" /><circle cx="-18" cy="-14" r="24" /><circle cx="18" cy="-10" r="20" /></g></g>)}
          <path d="M0 490q30-50 80-25 30-45 90-15 50-45 100-5 55-35 90 5 30-15 40 0v150H0z" fill="#fff" stroke={INK} strokeWidth="3" />
        </>
      )}
      {night && <rect width="400" height="600" fill="#1d1846" opacity=".45" />}
    </svg>
  );
}
