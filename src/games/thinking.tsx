// 생각하는 놀이: 같은 그림, 개수 세기, 그림자
import { useState } from 'react';
import { RULES } from '../domain/difficulty';
import { sfx } from '../services/audio';
import { say } from '../services/speech';
import type { GameProps } from './index';
import { emojisOf, shuffle, useLater } from './util';

export function Pairs({ world, level, onWin, onMistake }: GameProps) {
  const pairs = RULES.pairs.pairs[level];
  const [cards] = useState(() => shuffle(shuffle(emojisOf(world)).slice(0, pairs).flatMap((e) => [e, e])));
  const [open, setOpen] = useState<number[]>([]);
  const [done, setDone] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const later = useLater();
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || done.includes(i)) return;
    sfx('tap');
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    const same = cards[next[0]!] === cards[next[1]!];
    // 처음 몇 번은 어디에 있는지 몰라 틀리는 것이 당연합니다.
    if (!same) {
      setMisses(misses + 1);
      if (misses >= pairs) onMistake();
    }
    later(same ? 450 : 1100, () => {
      setOpen([]);
      if (!same) return;
      sfx('sparkle');
      const all = [...done, ...next];
      setDone(all);
      if (all.length === cards.length) later(500, onWin);
    });
  };
  return (
    <div className="pairs" style={{ gridTemplateColumns: `repeat(${pairs === 3 ? 3 : pairs === 2 ? 2 : 4}, 1fr)` }}>
      {cards.map((c, i) => {
        const up = open.includes(i) || done.includes(i);
        return (
          <button key={i} type="button" className={`paircard ${up ? 'up' : ''}`} data-face={c} aria-label={up ? c : '뒤집힌 카드'} onClick={() => flip(i)}>
            {up ? c : '❓'}
          </button>
        );
      })}
    </div>
  );
}

const NUMBERS = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const ROUNDS = 3;

export function Count({ world, level, onWin, onMistake }: GameProps) {
  const max = RULES.count.max[level];
  const make = () => {
    const n = 1 + ((Math.random() * max) | 0);
    return { n, choices: shuffle([n, n + 1, n > 1 ? n - 1 : n + 2]) };
  };
  const [round, setRound] = useState(0);
  const [q, setQ] = useState(make);
  const [counted, setCounted] = useState<number[]>([]);
  const [wrong, setWrong] = useState(0);
  const [right, setRight] = useState(false);
  const later = useLater();
  const touch = (i: number) => {
    if (counted.includes(i) || right) return;
    sfx('pop');
    say(NUMBERS[counted.length + 1]!);
    setCounted([...counted, i]);
  };
  const pick = (v: number) => {
    if (right) return;
    if (v !== q.n) {
      sfx('boing');
      onMistake();
      setWrong(wrong + 1);
      setCounted([]);
      return say('그림을 하나씩 눌러서 세어 볼까?');
    }
    sfx('sparkle');
    say(`맞았어, ${NUMBERS[v]}!`);
    setRight(true);
    later(900, () => {
      if (round + 1 >= ROUNDS) return onWin();
      setRound(round + 1);
      setQ(make());
      setCounted([]);
      setWrong(0);
      setRight(false);
    });
  };
  return (
    <>
      <div key={`${round}-${wrong}`} className={`countbox ${wrong ? 'shake' : ''}`}>
        {Array.from({ length: q.n }, (_, i) => (
          <button key={i} type="button" className={counted.includes(i) ? 'counted' : ''} aria-label={`${world.treasure.name} 세기`} onClick={() => touch(i)}>
            {world.treasure.emoji}
            {counted.includes(i) && <b>{counted.indexOf(i) + 1}</b>}
          </button>
        ))}
      </div>
      <div className="choices3">
        {q.choices.map((v) => <button key={v} type="button" className={`numbtn ${v === q.n && wrong >= 2 ? 'hint-glow' : ''}`} data-ok={v === q.n} onClick={() => pick(v)}>{v}</button>)}
      </div>
    </>
  );
}

export function Shadow({ world, level, onWin, onMistake }: GameProps) {
  const count = RULES.shadow.choices[level];
  const make = () => {
    const choices = shuffle(emojisOf(world)).slice(0, count);
    return { choices, target: choices[(Math.random() * choices.length) | 0]! };
  };
  const [round, setRound] = useState(0);
  const [q, setQ] = useState(make);
  const [wrong, setWrong] = useState(0);
  const [right, setRight] = useState(false);
  const later = useLater();
  const pick = (e: string) => {
    if (right) return;
    if (e !== q.target) {
      sfx('boing');
      onMistake();
      setWrong(wrong + 1);
      return say('모양을 잘 보고 다시 골라 볼까?');
    }
    sfx('sparkle');
    say('딩동댕!');
    setRight(true);
    later(1000, () => {
      if (round + 1 >= ROUNDS) return onWin();
      setRound(round + 1);
      setQ(make());
      setWrong(0);
      setRight(false);
    });
  };
  return (
    <>
      <div className={`shadowbox ${right ? 'reveal' : ''}`}><span>{q.target}</span></div>
      <div className="choices3" style={{ gridTemplateColumns: `repeat(${count === 3 ? 3 : 2}, 1fr)` }}>
        {q.choices.map((e) => <button key={e} type="button" className={`numbtn ${e === q.target && wrong >= 2 ? 'hint-glow' : ''}`} data-ok={e === q.target} onClick={() => pick(e)}>{e}</button>)}
      </div>
    </>
  );
}
