// 모험: 경쟁·점수·실패 없이 돌아다니며 발견합니다.
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/context';
import { ItemArt } from '../components/ItemArt';
import { PetView, type Mood } from '../components/PetView';
import { Scene } from '../components/Scene';
import { Btn, Confetti, Header } from '../components/ui';
import { itemById, nextReward } from '../content/items';
import { WORLDS, worldById, type GameId, type World, type WorldId } from '../content/worlds';
import { growth } from '../domain/growth';
import type { Pet } from '../domain/types';
import { sfx, unlockAudio } from '../services/audio';
import { say } from '../services/speech';

export function AdventureScreen() {
  const { repo, settings, go } = useApp();
  const [pet, setPet] = useState<Pet | null | undefined>(undefined);
  useEffect(() => {
    repo.listPets().then((l) => setPet(l.find((p) => p.id === settings.activePetId) ?? l[0] ?? null));
    say('어디로 모험을 떠날까요?');
  }, []);
  return (
    <div className="screen">
      <Header title="모험 떠나기" onBack={() => go({ name: 'home' })} speak="가고 싶은 곳을 눌러 보세요" />
      {pet === null ? (
        <div className="scroll center-col">
          <p className="hint">함께 떠날 친구가 필요해요</p>
          <button type="button" className="cta" onClick={() => go({ name: 'drawMenu' })}>그림 그려서 친구 만들기</button>
        </div>
      ) : (
        <div className="worlds">
          {WORLDS.map((w) => (
            <button key={w.id} type="button" className="worldcard" aria-label={w.name} disabled={!pet} onClick={() => { unlockAudio(); sfx('fanfare'); go({ name: 'world', world: w.id, petId: pet!.id }); }}>
              <Scene world={w.id} spot={w.id === 'sky' ? 1 : 0} />
              <span><b>{w.emoji}</b> {w.name}</span>
              <em aria-hidden="true">{w.spots.map((s) => <i key={s.name}>{settings.friends.includes(s.friend.name) ? s.friend.emoji : '❔'}</i>)}</em>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** 숨은 물건은 갈 때마다 다른 곳에 있습니다. 친구·펫·놀잇감에 가려지는 자리는 뺍니다. */
const HIDING: [number, number][] = [[10, 80], [88, 56], [46, 16], [12, 18], [62, 44], [90, 40], [10, 46], [36, 36], [66, 12], [60, 66], [30, 14], [86, 14], [12, 62], [52, 30], [88, 26], [34, 56]];
const hide = (spots: World['spots']) => {
  const used = new Set<string>();
  return spots.map((s) => {
    const free = shuffle([...HIDING]).filter((h) => !used.has(String(h)) && s.things.every((t) => Math.abs(t.x - h[0]) > 15 || Math.abs(t.y - h[1]) > 10));
    const three = free.slice(0, 3);
    three.forEach((h) => used.add(String(h)));
    return three;
  });
};
/** 친구가 부탁하는 물건 */
const WANTS: [string, string][] = [['🍎', '사과'], ['🌸', '꽃'], ['🎈', '풍선'], ['⚽', '공'], ['🎁', '선물'], ['🍪', '쿠키'], ['📕', '책'], ['🧸', '곰 인형'], ['🔔', '종'], ['🍌', '바나나']];

export function WorldScreen({ worldId, petId }: { worldId: WorldId; petId: string }) {
  const { repo, update, go } = useApp();
  const world = worldById(worldId);
  const [pet, setPet] = useState<Pet | null>(null);
  const [spot, setSpot] = useState(0);
  const [mood, setMood] = useState<Mood>('walk');
  const [move, setMove] = useState('');
  const [bubble, setBubble] = useState('');
  const [found, setFound] = useState<string[]>([]);
  const [met, setMet] = useState<number[]>([]);
  const [game, setGame] = useState<GameId | null>(null);
  const [reward, setReward] = useState('');
  const got = useRef<Set<string>>(new Set());
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const here = world.spots[spot]!;
  const [hidden] = useState(() => hide(world.spots));
  const [quest, setQuest] = useState<{ want: [string, string]; choices: [string, string][] } | null>(null);
  const helped = useRef(new Set<number>());

  const later = (ms: number, fn: () => void) => timers.current.push(setTimeout(fn, ms));
  const talk = (text: string, ms = 2600) => {
    setBubble(text);
    say(text);
    later(ms, () => setBubble((b) => (b === text ? '' : b)));
  };

  useEffect(() => {
    repo.getPet(petId).then((p) => {
      if (!p) return go({ name: 'adventure' });
      const next = { ...p, adventures: (p.adventures ?? 0) + 1 };
      setPet(next);
      void repo.savePet(next);
    });
    return () => timers.current.forEach(clearTimeout);
  }, [petId]);

  useEffect(() => {
    setMood('walk');
    setMove('');
    const t = setTimeout(() => {
      setMood('idle');
      talk(here.intro);
    }, 1200);
    return () => clearTimeout(t);
  }, [spot]);

  const give = () => {
    update((s) => {
      const id = nextReward(s.inventory, world.rewards);
      if (!id || got.current.has(id)) return {};
      got.current.add(id);
      later(0, () => {
        sfx('fanfare');
        setReward(id);
        say(`${itemById(id)!.name}, 찾았다!`);
      });
      return { inventory: [...s.inventory, id] };
    });
  };

  const collect = (key: string) => {
    if (found.includes(key)) return;
    const next = [...found, key];
    setFound(next);
    sfx('sparkle');
    if (next.length % 3 === 0) later(700, give);
    else talk(`${world.treasure.name} 찾았다!`, 1600);
  };

  const play = (t: World['spots'][number]['things'][number]) => {
    unlockAudio();
    sfx('boing');
    talk(t.say);
    setMood('play');
    setMove(t.move ?? '');
    later(2600, () => {
      setMood('idle');
      setMove('');
    });
  };

  const meet = () => {
    unlockAudio();
    sfx('purr');
    talk(here.friend.hello);
    setMood('happy');
    later(1800, () => setMood('idle'));
    if (!met.includes(spot)) {
      setMet([...met, spot]);
      update((s) => ({ friends: [...new Set([...s.friends, here.friend.name])] }));
    }
    // 인사한 뒤에는 작은 부탁을 합니다.
    if (!helped.current.has(spot) && !quest) {
      const choices = shuffle([...WANTS]).slice(0, 3);
      const want = choices[(Math.random() * 3) | 0]!;
      later(1900, () => {
        setQuest({ want, choices });
        say(`${want[1]} 좀 가져다줄래?`);
      });
    }
  };
  const answer = (c: [string, string]) => {
    if (!quest) return;
    if (c[1] !== quest.want[1]) {
      sfx('boing');
      const batchim = (w: string) => (w.charCodeAt(w.length - 1) - 0xac00) % 28 !== 0;
      return say(`그건 ${c[1]}${batchim(c[1]) ? '이야' : '야'}. ${quest.want[1]}${batchim(quest.want[1]) ? '을' : '를'} 찾아 줘`);
    }
    helped.current.add(spot);
    setQuest(null);
    sfx('fanfare');
    setMood('happy');
    talk('고마워! 넌 정말 친절해');
    later(2200, () => setMood('idle'));
    // 부탁을 두 번 들어줄 때마다 선물
    if (helped.current.size % 2 === 0) later(1200, give);
  };

  const travel = (d: number) => {
    unlockAudio();
    sfx('pop');
    setBubble('');
    setQuest(null);
    setSpot(spot + d);
  };

  return (
    <div className="screen world">
      <Header title={here.name} onBack={() => go({ name: 'adventure' })} speak={here.intro}>
        <span className="counter" aria-label={`찾은 ${world.treasure.name} ${found.length}개`}>{world.treasure.emoji} {found.length}</span>
      </Header>

      <div className="field-area">
        <Scene world={worldId} spot={spot} />
        {here.things.map((t) => (
          <button key={`${spot}-${t.label}`} type="button" className="thing" aria-label={t.label} style={{ left: `${t.x}%`, top: `${t.y}%` }} onClick={() => play(t)}>
            {t.emoji}
          </button>
        ))}
        {hidden[spot]!.map(([x, y], i) => {
          const key = `${spot}:${i}`;
          return found.includes(key) ? null : (
            <button key={key} type="button" className="hidden-thing" aria-label={`숨은 ${world.treasure.name}`} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.6}s` }} onClick={() => collect(key)}>
              {world.treasure.emoji}
            </button>
          );
        })}
        <button key={`friend-${spot}`} type="button" className="friend" aria-label={`친구 ${here.friend.name}`} onClick={meet}>
          <span>{here.friend.emoji}</span>
          {met.includes(spot) && <em>💕</em>}
        </button>
        {pet && (
          <div key={`pet-${spot}`} className={`traveler ${move}`}>
            {bubble && <p className="speech">{bubble}</p>}
            <PetView sprite={pet.sprite} face={pet.face} outfit={pet.outfit} mood={mood} size={Math.round(130 * growth(pet).scale)} />
          </div>
        )}
        {quest && (
          <div className="quest" role="group" aria-label="친구의 부탁">
            <p>{here.friend.emoji} {quest.want[1]} 좀 가져다줄래?</p>
            <div>
              {quest.choices.map((c) => <button key={c[1]} type="button" data-want={c[1] === quest.want[1]} aria-label={`${c[1]} 주기`} onClick={() => answer(c)}>{c[0]}</button>)}
            </div>
          </div>
        )}
      </div>

      <div className="travelbar">
        <Btn onClick={() => travel(-1)} icon="back" label="이전 장소" disabled={spot === 0} className="h-14 w-14" />
        {here.game ? (
          <button type="button" className="cta" onClick={() => { unlockAudio(); sfx('pop'); setBubble(''); setGame(here.game!); }}>🎲 놀이하기</button>
        ) : (
          <span className="dots">{world.spots.map((_, i) => <i key={i} className={i === spot ? 'on' : ''} />)}</span>
        )}
        {spot < 2 ? (
          <Btn onClick={() => travel(1)} icon="next" label="다음 장소" className="h-14 w-14" />
        ) : (
          <button type="button" className="btn h-14 w-14" aria-label="집으로" onClick={() => go({ name: 'house' })}>🏠</button>
        )}
      </div>

      {game && <Game id={game} world={world} onClose={() => setGame(null)} onWin={() => { setGame(null); give(); setMood('happy'); talk('정말 재미있었어!'); later(2200, () => setMood('idle')); }} />}

      {reward && (
        <div className="scrim center" role="dialog" aria-label="새 물건">
          <Confetti />
          <div className="saving">
            <ItemArt item={itemById(reward)!} size={130} />
            <b>{itemById(reward)!.name}</b>
            <p className="muted">{itemById(reward)!.kind === 'furniture' ? '우리 집에 놓을 수 있어요' : '옷장에서 입을 수 있어요'}</p>
            <button type="button" className="cta" onClick={() => setReward('')}>좋아!</button>
          </div>
        </div>
      )}
    </div>
  );
}

const shuffle = <T,>(a: T[]) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
};

function Game({ id, world, onWin, onClose }: { id: GameId; world: World; onWin: () => void; onClose: () => void }) {
  const [title, help] = {
    pairs: ['같은 그림 찾기', '똑같은 그림 두 개를 찾아 보세요'],
    catch: [`${world.treasure.name} 모으기`, '둥실둥실 떠다니는 것을 눌러 주세요'],
    dig: ['살살 파 보기', '손가락으로 문질러 보물을 찾아요'],
    count: ['몇 개일까', '모두 몇 개인지 세어 보세요'],
    shadow: ['그림자 맞추기', '그림자의 주인을 찾아 보세요'],
    melody: ['따라 누르기', '반짝이는 순서대로 눌러 보세요'],
  }[id];
  useEffect(() => say(help!), []);
  return (
    <div className="scrim center" role="dialog" aria-label={title}>
      <div className="gamebox">
        <div className="row">
          <h2 className="title flex-1">{title}</h2>
          <Btn onClick={onClose} icon="close" label="그만하기" className="h-11 w-11" size={22} />
        </div>
        {id === 'pairs' && <Pairs world={world} onWin={onWin} />}
        {id === 'catch' && <Catch world={world} onWin={onWin} />}
        {id === 'dig' && <Dig world={world} onWin={onWin} />}
        {id === 'count' && <Count world={world} onWin={onWin} />}
        {id === 'shadow' && <Shadow world={world} onWin={onWin} />}
        {id === 'melody' && <Melody onWin={onWin} />}
      </div>
    </div>
  );
}

function Pairs({ world, onWin }: { world: World; onWin: () => void }) {
  const [cards] = useState(() => shuffle([world.treasure.emoji, ...world.spots.slice(0, 2).map((s) => s.friend.emoji)].flatMap((e) => [e, e])));
  const [open, setOpen] = useState<number[]>([]);
  const [done, setDone] = useState<number[]>([]);
  const flip = (i: number) => {
    if (open.length === 2 || open.includes(i) || done.includes(i)) return;
    sfx('tap');
    const next = [...open, i];
    setOpen(next);
    if (next.length < 2) return;
    const same = cards[next[0]!] === cards[next[1]!];
    setTimeout(() => {
      setOpen([]);
      if (!same) return;
      sfx('sparkle');
      setDone((d) => {
        const all = [...d, ...next];
        if (all.length === cards.length) setTimeout(onWin, 500);
        return all;
      });
    }, same ? 450 : 1100);
  };
  return (
    <div className="pairs">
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

function Catch({ world, onWin }: { world: World; onWin: () => void }) {
  const [caught, setCaught] = useState<number[]>([]);
  const total = 8;
  const tap = (i: number) => {
    if (caught.includes(i)) return;
    sfx('pop');
    const next = [...caught, i];
    setCaught(next);
    if (next.length === total) setTimeout(onWin, 600);
  };
  return (
    <>
      <div className="catcharea">
        {Array.from({ length: total }, (_, i) =>
          caught.includes(i) ? null : (
            <button key={i} type="button" className="floater" aria-label={`${world.treasure.name} 잡기`} style={{ left: `${8 + ((i * 31) % 76)}%`, top: `${8 + ((i * 47) % 72)}%`, animationDelay: `${-i * 0.7}s` }} onPointerDown={() => tap(i)} onClick={() => tap(i)}>
              {world.treasure.emoji}
            </button>
          ),
        )}
      </div>
      <p className="hint">{world.treasure.emoji.repeat(caught.length) || '눌러 보세요'}</p>
    </>
  );
}

function Dig({ world, onWin }: { world: World; onWin: () => void }) {
  const [cleared, setCleared] = useState<number[]>([]);
  const won = useRef(false);
  const N = 36;
  const dig = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y) as HTMLElement | null;
    const i = el?.dataset.cell;
    if (i === undefined) return;
    setCleared((c) => {
      if (c.includes(+i)) return c;
      if (c.length % 3 === 0) sfx('bubble');
      const next = [...c, +i];
      if (next.length >= N * 0.7 && !won.current) {
        won.current = true;
        setTimeout(onWin, 700);
      }
      return next;
    });
  };
  return (
    <div className="digarea" onPointerDown={(e) => { e.currentTarget.releasePointerCapture?.(e.pointerId); dig(e.clientX, e.clientY); }} onPointerMove={(e) => dig(e.clientX, e.clientY)}>
      <span className="prize">🎁{world.treasure.emoji}</span>
      <div className="sand">
        {Array.from({ length: N }, (_, i) => <i key={i} data-cell={i} className={cleared.includes(i) ? 'gone' : ''} />)}
      </div>
    </div>
  );
}

function Count({ world, onWin }: { world: World; onWin: () => void }) {
  const make = () => {
    const n = 2 + ((Math.random() * 5) | 0);
    const choices = shuffle([n, n + 1, n > 2 ? n - 1 : n + 2]);
    return { n, choices };
  };
  const [round, setRound] = useState(0);
  const [q, setQ] = useState(make);
  const [shake, setShake] = useState(false);
  const pick = (v: number) => {
    if (v !== q.n) {
      sfx('boing');
      say('다시 한 번 세어 볼까?');
      setShake(true);
      return setTimeout(() => setShake(false), 500);
    }
    sfx('sparkle');
    say(`맞았어, ${['', '한 개', '두 개', '세 개', '네 개', '다섯 개', '여섯 개', '일곱 개'][v]!}!`);
    if (round >= 2) return setTimeout(onWin, 800);
    setRound(round + 1);
    setQ(make());
  };
  return (
    <>
      <div className={`countbox ${shake ? 'shake' : ''}`}>{Array.from({ length: q.n }, (_, i) => <span key={i}>{world.treasure.emoji}</span>)}</div>
      <div className="choices3">
        {q.choices.map((v) => <button key={v} type="button" className="numbtn" data-ok={v === q.n} onClick={() => pick(v)}>{v}</button>)}
      </div>
    </>
  );
}

function Shadow({ world, onWin }: { world: World; onWin: () => void }) {
  const pool = [...new Set(world.spots.flatMap((s) => [s.friend.emoji, ...s.things.map((t) => t.emoji)]))];
  const make = () => {
    const choices = shuffle([...pool]).slice(0, 3);
    return { choices, target: choices[(Math.random() * 3) | 0]! };
  };
  const [round, setRound] = useState(0);
  const [q, setQ] = useState(make);
  const pick = (e: string) => {
    if (e !== q.target) {
      sfx('boing');
      return say('모양을 잘 보고 다시 골라 볼까?');
    }
    sfx('sparkle');
    say('딩동댕!');
    if (round >= 2) return setTimeout(onWin, 800);
    setRound(round + 1);
    setQ(make());
  };
  return (
    <>
      <div className="shadowbox"><span>{q.target}</span></div>
      <div className="choices3">
        {q.choices.map((e) => <button key={e} type="button" className="numbtn" data-ok={e === q.target} onClick={() => pick(e)}>{e}</button>)}
      </div>
    </>
  );
}

const PADS = [['#ff7a6b', '🔴', 523], ['#ffd95a', '🟡', 659], ['#6fce8d', '🟢', 784], ['#69b8f5', '🔵', 988]] as const;

function Melody({ onWin }: { onWin: () => void }) {
  const [seq, setSeq] = useState(() => [(Math.random() * 4) | 0, (Math.random() * 4) | 0]);
  const [lit, setLit] = useState(-1);
  const [step, setStep] = useState(0);
  const [showing, setShowing] = useState(true);
  const [replay, setReplay] = useState(0);
  useEffect(() => {
    setShowing(true);
    setStep(0);
    const ids = seq.map((pad, i) => [
      setTimeout(() => { setLit(pad); sfx(pad % 2 ? 'pop' : 'tap'); }, 700 + i * 750),
      setTimeout(() => setLit(-1), 700 + i * 750 + 450),
    ]).flat();
    ids.push(setTimeout(() => setShowing(false), 700 + seq.length * 750));
    return () => ids.forEach(clearTimeout);
  }, [seq, replay]);
  const press = (i: number) => {
    if (showing) return;
    setLit(i);
    setTimeout(() => setLit(-1), 220);
    sfx(i % 2 ? 'pop' : 'tap');
    if (seq[step] !== i) {
      say('한 번 더 보여 줄게');
      setShowing(true);
      return setTimeout(() => setReplay((n) => n + 1), 700);
    }
    if (step + 1 < seq.length) return setStep(step + 1);
    sfx('sparkle');
    setShowing(true);
    if (seq.length >= 4) return setTimeout(onWin, 700);
    say('잘했어! 하나 더');
    setTimeout(() => setSeq([...seq, (Math.random() * 4) | 0]), 900);
  };
  return (
    <>
      <p className="hint">{showing ? '잘 보세요' : '이제 눌러 보세요'}</p>
      <div className="pads" data-seq={seq.join('')} data-ready={!showing}>
        {PADS.map(([color, mark], i) => (
          <button key={mark} type="button" className={`pad ${lit === i ? 'lit' : ''}`} style={{ background: color }} aria-label={`${i + 1}번 버튼`} onClick={() => press(i)}>{mark}</button>
        ))}
      </div>
    </>
  );
}
