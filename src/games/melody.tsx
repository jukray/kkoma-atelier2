// 따라 누르기: 색깔 건반이 울리는 순서를 기억해 누릅니다.
import { useEffect, useState } from 'react';
import { RULES } from '../domain/difficulty';
import { note, sfx } from '../services/audio';
import { say } from '../services/speech';
import type { GameProps } from './index';
import { useLater } from './util';

const PADS = [['#ff7a6b', '🔴', 523], ['#69b8f5', '🔵', 784], ['#ffd95a', '🟡', 659], ['#6fce8d', '🟢', 988]] as const;

export function Melody({ level, onWin, onMistake }: GameProps) {
  const rule = RULES.melody;
  const pads = PADS.slice(0, rule.pads[level]);
  const pace = rule.pace[level];
  const any = () => (Math.random() * pads.length) | 0;
  const [seq, setSeq] = useState(() => Array.from({ length: rule.from[level] }, any));
  const [lit, setLit] = useState(-1);
  const [step, setStep] = useState(0);
  const [showing, setShowing] = useState(true);
  const [replay, setReplay] = useState(0);
  const [wrong, setWrong] = useState(0);
  const later = useLater();

  useEffect(() => {
    setShowing(true);
    setStep(0);
    const ids = seq.map((pad, i) => [
      setTimeout(() => { setLit(pad); note(PADS[pad]![2]); }, 700 + i * pace),
      setTimeout(() => setLit(-1), 700 + i * pace + pace * 0.6),
    ]).flat();
    ids.push(setTimeout(() => setShowing(false), 700 + seq.length * pace));
    return () => ids.forEach(clearTimeout);
  }, [seq, replay]);

  const press = (i: number) => {
    if (showing) return;
    setLit(i);
    later(220, () => setLit(-1));
    if (seq[step] !== i) {
      sfx('boing');
      onMistake();
      setWrong(wrong + 1);
      say('한 번 더 보여 줄게');
      setShowing(true);
      return later(900, () => setReplay((n) => n + 1));
    }
    note(PADS[i]![2]);
    if (step + 1 < seq.length) return setStep(step + 1);
    setShowing(true);
    setWrong(0);
    later(300, () => sfx('sparkle'));
    if (seq.length >= rule.to[level]) return later(900, onWin);
    say('잘했어! 하나 더');
    later(1100, () => setSeq([...seq, any()]));
  };

  return (
    <>
      <p className="hint">{showing ? '👀 잘 보세요' : '👆 이제 눌러 보세요'}</p>
      <div className="pads" data-seq={seq.join('')} data-ready={!showing}>
        {pads.map(([color, mark], i) => (
          <button key={mark} type="button" className={`pad ${lit === i ? 'lit' : ''} ${!showing && wrong >= 2 && seq[step] === i ? 'hint-glow' : ''}`} style={{ background: color }} aria-label={`${i + 1}번 건반`} onClick={() => press(i)}>{mark}</button>
        ))}
      </div>
    </>
  );
}
