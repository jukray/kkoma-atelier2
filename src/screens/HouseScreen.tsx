// 나의 집 꾸미기와 옷장
import { useUi } from '../components/useUi';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/context';
import { Icon } from '../components/icons';
import { ItemArt } from '../components/ItemArt';
import { PetView, type Mood } from '../components/PetView';
import { Btn, Header } from '../components/ui';
import { ITEMS, SLOTS, STARTERS, itemById, type Slot, type Use } from '../content/items';
import { growth } from '../domain/growth';
import type { HouseState, Pet } from '../domain/types';
import { sfx, unlockAudio } from '../services/audio';
import { say } from '../services/speech';

const ROOMS = [
  { name: '복숭아방', wall: '#ffe3d3', floor: '#e2ad7d' },
  { name: '숲속방', wall: '#dcf2d8', floor: '#c49a6c' },
  { name: '바다방', wall: '#cdeaf8', floor: '#e8d3a2' },
  { name: '별빛방', wall: '#8d83c4', floor: '#6b5f9e' },
];
const LIGHTS = ['낮', '노을', '밤'];
const USES: Record<Use, { mood: Mood; say: string }> = {
  sleep: { mood: 'sleep', say: '포근하다. 쿨쿨' },
  sit: { mood: 'pat', say: '소파가 푹신푹신해' },
  play: { mood: 'play', say: '우와, 신난다!' },
  eat: { mood: 'eat', say: '냠냠 간식 시간' },
  wash: { mood: 'wash', say: '거품 목욕 좋아!' },
  light: { mood: 'happy', say: '불빛이 바뀌었어' },
  look: { mood: 'happy', say: '예쁘다!' },
};

function useActivePet() {
  const { repo, settings } = useApp();
  const [pet, setPet] = useState<Pet | null>(null);
  useEffect(() => {
    repo.listPets().then((l) => setPet(l.find((p) => p.id === settings.activePetId) ?? l[0] ?? null));
  }, []);
  return pet;
}

export function HouseScreen() {
  const { settings, update, go } = useApp();
  const pet = useActivePet();
  const [edit, setEdit] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [at, setAt] = useState<[number, number]>([50, 80]);
  const [mood, setMood] = useState<Mood>('idle');
  const [bubble, setBubble] = useState('');
  const [width, setWidth] = useState(360);
  const room = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const house = settings.house;
  const theme = ROOMS[house.theme % ROOMS.length]!;
  const owned = [...STARTERS, ...settings.inventory];
  const tray = ITEMS.filter((i) => i.kind === 'furniture');

  const setHouse = (patch: Partial<HouseState>) => update((s) => ({ house: { ...s.house, ...patch } }));
  const clear = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    const el = room.current!;
    const ro = new ResizeObserver(() => setWidth(Math.min(el.clientWidth, el.clientHeight * 0.95)));
    ro.observe(el);
    say('우리 집이에요. 가구를 누르면 친구가 놀러 가요');
    return () => {
      ro.disconnect();
      clear();
    };
  }, []);

  /** 펫이 가구까지 걸어가서 사용합니다. */
  const use = (index: number) => {
    const f = house.furniture[index]!;
    const item = itemById(f.id)!;
    const u = USES[item.use ?? 'look'];
    unlockAudio();
    sfx('pop');
    clear();
    setBubble('');
    setMood('walk');
    setAt([Math.max(28, Math.min(72, f.x)), Math.min(96, f.y + 4)]);
    timers.current.push(setTimeout(() => {
      setMood(u.mood);
      setBubble(u.say);
      say(u.say);
      sfx(item.use === 'sleep' ? 'snore' : item.use === 'eat' ? 'chew' : item.use === 'wash' ? 'bubble' : 'boing');
      if (item.use === 'light') setHouse({ light: (house.light + 1) % LIGHTS.length });
    }, 1300));
    timers.current.push(setTimeout(() => {
      setMood('idle');
      setBubble('');
    }, item.use === 'sleep' ? 7000 : 4200));
  };

  const point = (e: React.PointerEvent): [number, number] => {
    const r = room.current!.getBoundingClientRect();
    return [Math.max(10, Math.min(90, ((e.clientX - r.left) / r.width) * 100)), Math.max(30, Math.min(95, ((e.clientY - r.top) / r.height) * 100))];
  };
  const move = (e: React.PointerEvent) => {
    if (drag.current === null) return;
    const [x, y] = point(e);
    const i = drag.current;
    setHouse({ furniture: house.furniture.map((f, j) => (j === i ? { ...f, x: Math.round(x), y: Math.round(y) } : f)) });
  };

  const add = (id: string) => {
    if (!owned.includes(id)) return say('모험에서 찾을 수 있어요');
    const i = house.furniture.findIndex((f) => f.id === id);
    if (i >= 0) return setSelected(i);
    sfx('pop');
    setHouse({ furniture: [...house.furniture, { id, x: 50, y: 70 }] });
    setSelected(house.furniture.length);
    say(`${itemById(id)!.name}. 손가락으로 옮겨 보세요`);
  };

  return (
    <div className="screen house">
      <Header title="나의 집" onBack={() => go({ name: 'home' })} speak={edit ? '가구를 끌어서 옮겨 보세요' : '가구를 눌러 보세요'}>
        <button type="button" className={`btn wide ${edit ? 'btn-on' : ''}`} aria-pressed={edit} onClick={() => { sfx('tap'); clear(); setMood('idle'); setBubble(''); setSelected(-1); setEdit(!edit); }}>
          {edit ? '✅ 다 했어' : '🛠️ 꾸미기'}
        </button>
      </Header>

      <div ref={room} className={`houseroom light${house.light % 3}`} style={{ background: theme.wall }}>
        <div className="housefloor" style={{ background: theme.floor }} />
        <div className="window small" aria-hidden="true">{house.light % 3 === 2 ? <i className="moon" /> : <i className="sun" />}</div>
        {house.furniture.map((f, i) => {
          const item = itemById(f.id);
          if (!item) return null;
          const s = width * (item.w ?? 0.25);
          return (
            <button
              key={f.id}
              type="button"
              className={`furni ${edit && selected === i ? 'picked' : ''}`}
              aria-label={item.name}
              style={{ left: `${f.x}%`, top: `${f.y}%`, width: s, height: s, zIndex: Math.round(f.y) }}
              onPointerDown={(e) => {
                if (!edit) return;
                drag.current = i;
                setSelected(i);
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={move}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
              onClick={() => !edit && use(i)}
            >
              <ItemArt item={item} />
            </button>
          );
        })}
        {pet && !edit && (
          <div className="housepet" style={{ left: `${at[0]}%`, top: `${at[1]}%`, zIndex: Math.round(at[1]) + 1 }}>
            {bubble && <p className="speech">{bubble}</p>}
            <PetView sprite={pet.sprite} face={pet.face} outfit={pet.outfit} mood={mood} size={Math.round(width * 0.52 * growth(pet).scale)} />
          </div>
        )}
        {pet === null && !edit && <p className="houseempty">그림으로 친구를 만들면 여기에서 살아요</p>}
      </div>

      {edit ? (
        <div className="tray">
          <div className="row">
            <button type="button" className="mini" onClick={() => { sfx('sparkle'); setHouse({ theme: (house.theme + 1) % ROOMS.length }); say(ROOMS[(house.theme + 1) % ROOMS.length]!.name); }}>🎨 벽지 {theme.name}</button>
            <button type="button" className="mini" onClick={() => { sfx('tap'); setHouse({ light: (house.light + 1) % 3 }); }}>💡 {LIGHTS[house.light % 3]}</button>
            <button type="button" className="mini" disabled={selected < 0} onClick={() => { sfx('pop'); setHouse({ furniture: house.furniture.filter((_, j) => j !== selected) }); setSelected(-1); }}>📦 치우기</button>
          </div>
          <div className="itemrow">
            {tray.map((i) => (
              <button key={i.id} type="button" className={`itembtn ${house.furniture.some((f) => f.id === i.id) ? 'on' : ''}`} aria-label={owned.includes(i.id) ? i.name : `${i.name} (아직 없음)`} onClick={() => add(i.id)}>
                <ItemArt item={i} size={52} locked={!owned.includes(i.id)} />
                <span>{owned.includes(i.id) ? i.name : '모험에서'}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="foot">
          <div className="row">
            {pet && <button type="button" className="btn wide" onClick={() => go({ name: 'dress', petId: pet.id })}>👒 옷 입히기</button>}
            <button type="button" className="btn wide" onClick={() => go({ name: 'adventure' })}><Icon name="adventure" size={26} /><span>물건 찾으러 가기</span></button>
          </div>
        </div>
      )}
    </div>
  );
}

export function WardrobeScreen({ petId }: { petId: string }) {
  const ui = useUi();
  const { repo, settings, go } = useApp();
  const [pet, setPet] = useState<Pet | null>(null);
  const [slot, setSlot] = useState<Slot>('hat');
  const [mood, setMood] = useState<Mood>('idle');
  const owned = [...STARTERS, ...settings.inventory];

  useEffect(() => {
    repo.getPet(petId).then((p) => (p ? setPet(p) : go({ name: 'pets' })));
    say('무엇을 입어 볼까요?');
  }, [petId]);
  if (!pet) return <div className="screen" />;

  const wear = (id: string) => {
    unlockAudio();
    if (!owned.includes(id)) return say('모험에서 찾을 수 있어요');
    const outfit = { ...pet.outfit };
    if (outfit[slot] === id) delete outfit[slot];
    else outfit[slot] = id;
    const next = { ...pet, outfit };
    setPet(next);
    void repo.savePet(next);
    sfx('sparkle');
    say(outfit[slot] ? `${itemById(id)!.name}, 잘 어울려!` : '벗었어');
    setMood('happy');
    setTimeout(() => setMood('idle'), 1400);
  };

  return (
    <div className="screen">
      <Header title={`${pet.name}의 옷장`} onBack={() => go({ name: 'care', petId })} speak="눌러서 입고, 한 번 더 누르면 벗어요" />
      <div className="dressstage">
        <PetView sprite={pet.sprite} face={pet.face} outfit={pet.outfit} mood={mood} size={ui(200 * growth(pet).scale)} />
      </div>
      <div className="cats">
        {SLOTS.map((s) => (
          <button key={s.id} type="button" className={`cat ${slot === s.id ? 'cat-on' : ''}`} aria-pressed={slot === s.id} onClick={() => { sfx('tap'); setSlot(s.id); say(s.name); }}>
            <ItemArt item={ITEMS.find((i) => i.kind === s.id)!} size={30} />
            <span>{s.name}</span>
          </button>
        ))}
      </div>
      <div className="itemrow wardrobe">
        {ITEMS.filter((i) => i.kind === slot).map((i) => (
          <button key={i.id} type="button" className={`itembtn ${pet.outfit?.[slot] === i.id ? 'on' : ''}`} aria-label={owned.includes(i.id) ? i.name : `${i.name} (아직 없음)`} onClick={() => wear(i.id)}>
            <ItemArt item={i} size={64} locked={!owned.includes(i.id)} />
            <span>{owned.includes(i.id) ? i.name : '모험에서'}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
