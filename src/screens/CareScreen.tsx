// 펫 돌보기: 밥, 물, 씻기, 놀기, 잠, 쓰다듬기
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/context';
import { DRINKS, FOOD_GROUPS, favoriteFood, type Food } from '../content/foods';
import { Icon, type IconName } from '../components/icons';
import { PetView, type Mood } from '../components/PetView';
import { Btn, Header, josa } from '../components/ui';
import { careFor, restWhileAway } from '../domain/care';
import { growth } from '../domain/growth';
import type { CareAction, Pet, PetStats } from '../domain/types';
import { sfx, unlockAudio } from '../services/audio';
import { say } from '../services/speech';

type Mode = 'free' | 'choose' | 'choosedrink' | 'eating' | 'drinking' | 'washing' | 'rinsing' | 'playing' | 'sleeping' | 'petting';

const GAUGES: { key: keyof PetStats; icon: IconName; label: string; color: string }[] = [
  { key: 'full', icon: 'bowl', label: '배부름', color: '#ff9a4d' },
  { key: 'clean', icon: 'drop', label: '깨끗함', color: '#59c3f5' },
  { key: 'happy', icon: 'heart', label: '행복', color: '#ff6f91' },
  { key: 'energy', icon: 'bolt', label: '기운', color: '#ffcc33' },
];

interface Particle {
  id: number;
  x: number;
  y: number;
  s: number;
  kind: 'bubble' | 'heart' | 'drop' | 'spark';
}

const BUBBLES_NEEDED = 22;

export function CareScreen({ petId }: { petId: string }) {
  const { repo, go, update } = useApp();
  const [pet, setPet] = useState<Pet | null>(null);
  const [mode, setMode] = useState<Mode>('free');
  const [mood, setMood] = useState<Mood>('idle');
  const [food, setFood] = useState('');
  const [group, setGroup] = useState('fruit');
  const [bubble, setBubble] = useState('');
  const [parts, setParts] = useState<Particle[]>([]);
  const [hits, setHits] = useState(0);
  const [flying, setFlying] = useState(false);
  const [size, setSize] = useState(220);
  const petRef = useRef<Pet | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  const nextId = useRef(1);
  const travel = useRef(0);
  const last = useRef<[number, number] | null>(null);
  const counter = useRef(0);

  const later = (ms: number, fn: () => void) => {
    const id = setTimeout(() => {
      timers.current.delete(id);
      fn();
    }, ms);
    timers.current.add(id);
  };

  useEffect(() => {
    (async () => {
      const p = await repo.getPet(petId);
      if (!p) return go({ name: 'pets' });
      const rested = { ...p, stats: restWhileAway(p.stats, Date.now() - p.lastSeenAt), lastSeenAt: Date.now() };
      petRef.current = rested;
      setPet(rested);
      await repo.savePet(rested);
      update({ activePetId: p.id });
      say(`${josa(p.name, '이가')} 반가워해요`);
    })();
    return () => timers.current.forEach(clearTimeout);
  }, [petId]);

  useEffect(() => {
    const el = area.current;
    if (!el) return;
    const measure = () => setSize(Math.round(Math.max(110, Math.min(270, el.clientWidth * 0.62, el.clientHeight * 0.64))));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pet !== null]);

  if (!pet) return <div className="screen" />;

  const commit = (action: CareAction) => {
    const next = careFor(petRef.current!, action);
    const grew = growth(next).index > growth(petRef.current!).index;
    petRef.current = next;
    setPet(next);
    void repo.savePet(next);
    if (grew) later(2000, () => { sfx('fanfare'); speak(`우와! ${growth(next).name}가 되었어요!`); });
  };

  const speak = (text: string) => {
    setBubble(text);
    say(text);
    later(2200, () => setBubble(''));
  };

  const finish = (action: CareAction, text: string) => {
    commit(action);
    setMode('free');
    setParts([]);
    setMood('happy');
    sfx('sparkle');
    speak(text);
    later(1900, () => setMood('idle'));
  };

  const add = (p: Omit<Particle, 'id'>, life = 1400) => {
    const id = nextId.current++;
    setParts((list) => [...list.slice(-60), { ...p, id }]);
    if (life) later(life, () => setParts((list) => list.filter((q) => q.id !== id)));
  };

  // ── 각 활동 ───────────────────────────────
  const startFeed = () => {
    setMode('choose');
    setMood('idle');
    say('무엇을 먹을까요?');
  };
  const feed = (f: Food) => {
    const love = favoriteFood(pet.id).name === f.name;
    setFood(f.emoji);
    setMode('eating');
    setMood('idle');
    sfx('pop');
    later(750, () => {
      setMood('eat');
      sfx('chew');
      later(800, () => sfx('chew'));
      later(1600, () => sfx('chew'));
    });
    later(3100, () => {
      setFood('');
      if (love) for (let i = 0; i < 14; i++) later(i * 90, () => add({ x: 20 + Math.random() * 60, y: 20 + Math.random() * 50, s: 20 + Math.random() * 18, kind: 'heart' }, 1400));
      finish('feed', love ? `우와! 내가 제일 좋아하는 ${f.name}!` : `냠냠! ${f.name} 맛있다!`);
    });
  };
  const startDrink = () => {
    setMode('choosedrink');
    setMood('idle');
    say('무엇을 마실까요?');
  };
  const drink = (d: Food) => {
    setFood(d.emoji);
    setMode('drinking');
    setMood('idle');
    later(600, () => {
      setMood('drink');
      sfx('gulp');
      later(900, () => sfx('gulp'));
    });
    later(2700, () => {
      setFood('');
      finish('drink', `꿀꺽꿀꺽, ${d.name} 시원해!`);
    });
  };
  const startWash = () => {
    counter.current = 0;
    setHits(0);
    setParts([]);
    setMode('washing');
    setMood('idle');
    say('손가락으로 문질러서 거품을 내 주세요');
  };
  const rinse = () => {
    if (counter.current < 0) return; // 두 번 시작하지 않게
    counter.current = -1000;
    setMode('rinsing');
    setMood('wash');
    for (let i = 0; i < 36; i++) later(i * 45, () => add({ x: 18 + Math.random() * 64, y: 10, s: 8 + Math.random() * 8, kind: 'drop' }, 800));
    later(900, () => setParts((list) => list.filter((p) => p.kind !== 'bubble')));
    later(1900, () => {
      for (let i = 0; i < 12; i++) add({ x: 20 + Math.random() * 60, y: 30 + Math.random() * 50, s: 18 + Math.random() * 18, kind: 'spark' }, 1600);
      finish('wash', '뽀득뽀득, 깨끗해졌어!');
    });
  };
  const startPlay = () => {
    counter.current = 0;
    setHits(0);
    setMode('playing');
    setMood('idle');
    say('공을 눌러서 던져 주세요');
  };
  const throwBall = () => {
    if (flying) return;
    setFlying(true);
    sfx('pop');
    later(480, () => {
      setMood('play');
      sfx('boing');
    });
    later(1150, () => {
      setFlying(false);
      setMood('idle');
      counter.current += 1;
      setHits(counter.current);
      if (counter.current >= 3) finish('play', '우와, 정말 재미있다!');
    });
  };
  const sleep = () => {
    setMode('sleeping');
    setMood('sleep');
    say('잘 자, 좋은 꿈 꿔');
    for (let i = 0; i < 20; i++) later(600 + i * 3200, () => sfx('snore'));
  };
  const wake = () => {
    timers.current.forEach(clearTimeout);
    timers.current.clear();
    finish('sleep', '아함, 잘 잤다!');
  };
  const startPat = () => {
    counter.current = 0;
    setHits(0);
    setMode('petting');
    say('살살 쓰다듬어 주세요');
  };

  // ── 문지르기 / 쓰다듬기 ────────────────────
  const rubbing = mode === 'washing' || mode === 'petting' || mode === 'free';
  const onRub = (e: React.PointerEvent) => {
    if (!rubbing || !last.current) return;
    const [lx, ly] = last.current;
    travel.current += Math.hypot(e.clientX - lx, e.clientY - ly);
    last.current = [e.clientX, e.clientY];
    if (travel.current < 26) return;
    travel.current = 0;
    const r = area.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100;
    const y = ((e.clientY - r.top) / r.height) * 100;
    counter.current += 1;
    if (mode === 'washing') {
      sfx('bubble');
      add({ x: x + (Math.random() - 0.5) * 8, y: y + (Math.random() - 0.5) * 8, s: 18 + Math.random() * 28, kind: 'bubble' }, 0);
      setHits(counter.current);
      if (counter.current >= BUBBLES_NEEDED) rinse();
      return;
    }
    add({ x, y: y - 6, s: 20 + Math.random() * 12, kind: 'heart' });
    if (counter.current % 3 === 1) sfx('purr');
    setMood('pat');
    if (counter.current >= 10) {
      counter.current = 0;
      last.current = null;
      finish('pat', '헤헤, 기분 좋아!');
    }
  };
  const onRubStart = (e: React.PointerEvent) => {
    unlockAudio();
    if (!rubbing) return;
    if (mode === 'free') counter.current = 0;
    last.current = [e.clientX, e.clientY];
    travel.current = 20;
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onRubEnd = () => {
    last.current = null;
    if (mode === 'free' && mood === 'pat') setMood('idle');
  };

  const actions: { id: CareAction; icon: IconName; label: string; act: () => void }[] = [
    { id: 'feed', icon: 'food', label: '밥 주기', act: startFeed },
    { id: 'drink', icon: 'water', label: '물 마시기', act: startDrink },
    { id: 'wash', icon: 'wash', label: '씻기기', act: startWash },
    { id: 'play', icon: 'ball', label: '놀아주기', act: startPlay },
    { id: 'sleep', icon: 'sleep', label: '재우기', act: sleep },
    { id: 'pat', icon: 'hand', label: '쓰다듬기', act: startPat },
  ];

  return (
    <div className={`screen care ${mode === 'sleeping' ? 'night' : ''}`}>
      <Header title={pet.name} onBack={() => go({ name: 'home' })} speak={`${pet.name}랑 무엇을 할까요?`} />

      <div className="gauges">
        {GAUGES.map((g) => (
          <div key={g.key} className="gauge" role="meter" aria-label={g.label} aria-valuenow={pet.stats[g.key]} aria-valuemin={0} aria-valuemax={100}>
            <Icon name={g.icon} size={26} />
            <span className="bar"><i style={{ width: `${pet.stats[g.key]}%`, background: g.color }} /></span>
          </div>
        ))}
      </div>

      <div className="growbar">
        <span className="stage-name">{growth(pet).name}</span>
        <span className="bar" role="meter" aria-label="자라기" aria-valuenow={Math.round(growth(pet).progress * 100)}><i style={{ width: `${growth(pet).progress * 100}%` }} /></span>
        <button type="button" className="mini" disabled={mode !== 'free'} onClick={() => { sfx('pop'); go({ name: 'dress', petId: pet.id }); }}>👒 옷장</button>
      </div>

      <div ref={area} className="petarea" onPointerDown={onRubStart} onPointerMove={onRub} onPointerUp={onRubEnd} onPointerCancel={onRubEnd}>
        <div className="window small" aria-hidden="true">{mode === 'sleeping' ? <><i className="moon" /><i className="star s1" /><i className="star s2" /></> : <><i className="sun" /><i className="cloud c1" /></>}</div>
        <div className="floor" aria-hidden="true"><i className="rug" /></div>
        {mode === 'sleeping' && <div className="bed" style={{ width: size * 1.35, height: size * 0.34 }} aria-hidden="true" />}
        <div className="petspot">
          {bubble && <p className="speech">{bubble}</p>}
          <PetView sprite={pet.sprite} face={pet.face} outfit={pet.outfit} mood={mood} size={Math.round(size * growth(pet).scale)} />
          {mode === 'sleeping' && (
            <>
              <div className="blanket" style={{ width: size * 1.15, height: size * 0.4 }} aria-hidden="true" />
              <div className="zzz" aria-hidden="true"><b>Z</b><b>z</b><b>z</b></div>
            </>
          )}
        </div>

        {mode === 'eating' && <span className="morsel" aria-hidden="true">{food}</span>}
        {mode === 'drinking' && <span className="cup emoji-cup" aria-hidden="true">{food}</span>}
        {mode === 'playing' && (
          <button type="button" className={`ball ${flying ? 'throw' : ''}`} aria-label="공 던지기" onPointerDown={(e) => e.stopPropagation()} onClick={throwBall}>
            <Icon name="ball" size={76} />
          </button>
        )}
        {parts.map((p) => (
          <span key={p.id} className={`particle ${p.kind}`} style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s }} aria-hidden="true">
            {p.kind === 'heart' && <Icon name="heart" size={p.s} />}
            {p.kind === 'spark' && <Icon name="sparkle" size={p.s} />}
          </span>
        ))}
      </div>

      <div className="actions">
        {mode === 'choose' || mode === 'choosedrink' ? (
          <div className="foodpicker">
            <div className="foodtabs">
              {mode === 'choose' && FOOD_GROUPS.map((g) => (
                <button key={g.id} type="button" className={`cat ${group === g.id ? 'cat-on' : ''}`} aria-pressed={group === g.id} onClick={() => { sfx('tap'); setGroup(g.id); say(g.name); }}>{g.emoji} {g.name}</button>
              ))}
              <Btn onClick={() => setMode('free')} icon="back" label="그만" className="foodback" size={22} />
            </div>
            <div className="foodgrid">
              {(mode === 'choose' ? FOOD_GROUPS.find((g) => g.id === group)!.foods : DRINKS).map((f) => (
                <button key={f.name} type="button" className="fooditem" onClick={() => (mode === 'choose' ? feed(f) : drink(f))}>
                  <b>{f.emoji}</b>
                  <span>{f.name}</span>
                </button>
              ))}
            </div>
          </div>
        ) : mode === 'sleeping' ? (
          <button type="button" className="cta wake" onClick={wake}><Icon name="sparkle" size={30} /> 깨우기</button>
        ) : mode === 'washing' ? (
          <div className="guidebar">
            <Icon name="hand" size={36} />
            <span className="bar"><i style={{ width: `${(hits / BUBBLES_NEEDED) * 100}%` }} /></span>
            <Btn onClick={rinse} icon="drop" label="물 뿌리기" show className="wide" size={26} />
          </div>
        ) : mode === 'playing' ? (
          <div className="guidebar">
            <Icon name="ball" size={36} />
            <span className="stars">{[0, 1, 2].map((i) => <b key={i} className={i < hits ? 'on' : ''}>★</b>)}</span>
            <Btn onClick={() => { setMode('free'); setMood('idle'); }} icon="back" label="그만" show className="wide" size={24} />
          </div>
        ) : (
          actions.map((a) => (
            <Btn key={a.id} onClick={() => { unlockAudio(); a.act(); }} icon={a.icon} label={a.label} show size={40} className="action" disabled={mode !== 'free'} active={mode === 'petting' && a.id === 'pat'} />
          ))
        )}
      </div>
    </div>
  );
}
