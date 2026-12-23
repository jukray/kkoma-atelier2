// 홈: 아틀리에 방에서 펫이 돌아다닙니다.
import { uiScale } from '../components/useUi';
import { useEffect, useRef, useState } from 'react';
import { createSamplePet } from '../app/artworks';
import { importBackup } from '../data/backup';
import { useApp, type Route } from '../app/context';
import { Icon, type IconName } from '../components/icons';
import { PetView, type Mood } from '../components/PetView';
import { RoomWindow } from '../components/RoomWindow';
import { josa } from '../components/ui';
import { partOfDay } from '../domain/ambience';
import { growth } from '../domain/growth';
import { suggest, type Idea } from '../domain/suggest';
import type { Pet } from '../domain/types';
import { sfx, unlockAudio } from '../services/audio';
import { say } from '../services/speech';

export function HomeScreen() {
  const { repo, settings, update, reloadSettings, go } = useApp();
  const [pet, setPet] = useState<Pet | null | undefined>(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    repo.listPets().then((pets) => setPet(pets.find((p) => p.id === settings.activePetId) ?? pets[0] ?? null));
  }, [settings.activePetId]);

  const open = (route: Route) => {
    unlockAudio();
    sfx('pop');
    go(route);
  };

  const sample = async () => {
    unlockAudio();
    setBusy(true);
    await new Promise((r) => setTimeout(r, 60));
    const p = await createSamplePet(repo);
    update({ activePetId: p.id });
    setPet(p);
    setBusy(false);
    sfx('fanfare');
    say(`${josa(p.name, '이가')} 놀러 왔어요`);
  };

  /** 새 기기: 다른 기기에서 만든 작업실 파일을 바로 불러옵니다. */
  const load = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    try {
      await importBackup(repo, JSON.parse(await file.text()));
      await reloadSettings();
      const pets = await repo.listPets();
      setPet(pets[0] ?? null);
      say(pets[0] ? '친구들이 돌아왔어요' : '그림을 가져왔어요');
    } catch {
      say('이 파일은 열 수 없어요');
    }
    setBusy(false);
  };

  const menu: { key: string; icon: IconName; label: string; color: string; act: () => void }[] = [
    { key: 'draw', icon: 'draw', label: '그림 그리기', color: '#ffd9d2', act: () => open({ name: 'drawMenu' }) },
    { key: 'care', icon: 'pet', label: '펫 키우기', color: '#ffe8b8', act: () => (pet ? open({ name: 'care', petId: pet.id }) : (say('먼저 그림을 그려서 친구를 만들어요'), open({ name: 'drawMenu' }))) },
    { key: 'adv', icon: 'adventure', label: '모험 떠나기', color: '#d5f2df', act: () => open({ name: 'adventure' }) },
    { key: 'book', icon: 'book', label: '나의 동화책', color: '#e9defc', act: () => open({ name: 'storyNew' }) },
  ];
  const dock: typeof menu = [
    { key: 'gallery', icon: 'gallery', label: '나의 그림', color: '', act: () => open({ name: 'gallery' }) },
    { key: 'pets', icon: 'pets', label: '나의 펫', color: '', act: () => open({ name: 'pets' }) },
    { key: 'house', icon: 'house', label: '나의 집', color: '', act: () => open({ name: 'house' }) },
    { key: 'lib', icon: 'library', label: '동화책 보관함', color: '', act: () => open({ name: 'books' }) },
  ];

  return (
    <div className="screen home">
      <section className={`room at-${partOfDay(new Date().getHours())}`}>
        <RoomWindow />
        <div className="frames" aria-hidden="true"><i /><i /></div>
        <div className="floor" aria-hidden="true"><i className="rug" /></div>
        <div className="sign">
          <h1>꼬마 아틀리에</h1>
          {settings.childName && <p>{settings.childName}의 작업실</p>}
        </div>
        <button type="button" className="btn lockbtn" aria-label="부모 메뉴" onClick={() => open({ name: 'parent' })}>
          <Icon name="lock" size={24} />
        </button>

        {pet && <Wanderer pet={pet} />}
        {pet && <Whisper pet={pet} onOpen={open} />}
        {pet === null && (
          <div className="empty">
            <button type="button" className="easel" onClick={() => open({ name: 'drawMenu' })} aria-label="그림 그려서 친구 만들기">
              <svg viewBox="0 0 100 100" className="easelface" aria-hidden="true">
                <path d="M20 45c0-22 15-32 30-32s30 10 30 32-12 40-30 40-30-18-30-40z" fill="none" stroke="#3d3356" strokeWidth="3" strokeDasharray="6 6" />
                <circle cx="40" cy="45" r="4" fill="#3d3356" /><circle cx="60" cy="45" r="4" fill="#3d3356" />
                <path d="M40 62q10 8 20 0" fill="none" stroke="#3d3356" strokeWidth="3" strokeLinecap="round" />
              </svg>
              <span>그림을 그리면<br />친구가 태어나요</span>
            </button>
            <div className="row">
            <button type="button" className="btn samplebtn" disabled={busy} onClick={() => void sample()}>
              <Icon name="sparkle" size={22} /> {busy ? '친구가 오는 중' : '구경 친구'}
            </button>
            <label className="btn samplebtn filebtn" htmlFor="home-load">📂 파일 가져오기<input id="home-load" type="file" accept="application/json,.json" onChange={(e) => { void load(e.target.files?.[0]); e.target.value = ''; }} /></label>
            </div>
          </div>
        )}
      </section>

      <nav className="menu" aria-label="주요 메뉴">
        {menu.map((m) => (
          <button key={m.key} type="button" className="bigbtn" style={{ background: m.color }} onClick={m.act}>
            <Icon name={m.icon} size={52} />
            <span>{m.label}</span>
          </button>
        ))}
      </nav>
      <nav className="dock" aria-label="보관함">
        {dock.map((m) => (
          <button key={m.key} type="button" onClick={m.act}>
            <Icon name={m.icon} size={34} />
            <span>{m.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

function Wanderer({ pet }: { pet: Pet }) {
  const [x, setX] = useState(50);
  const [walked, setWalked] = useState(false); // 처음 자리를 잡을 때는 미끄러지지 않게
  const [mood, setMood] = useState<Mood>('idle');
  const [bubble, setBubble] = useState('');
  const [size, setSize] = useState(160);
  const [roomWidth, setRoomWidth] = useState(360);
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const excited = useRef(false);

  useEffect(() => {
    const room = ref.current!.parentElement!;
    const measure = () => {
      setRoomWidth(room.clientWidth);
      setSize(Math.round(Math.max(90, Math.min(280 * uiScale(), room.clientHeight * (uiScale() > 1 ? 0.56 : 0.48), room.clientWidth * 0.55))));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(room);
    const wander = setInterval(() => {
      if (excited.current) return;
      if (Math.random() < 0.6) {
        setWalked(true);
        setX(25 + Math.random() * 50);
        setMood('walk');
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setMood('idle'), 2400);
      } else if (partOfDay(new Date().getHours()) === 'night' && Math.random() < 0.5) {
        setMood('sleep'); // 밤에는 꾸벅꾸벅 좁니다.
      }
    }, 4200);
    return () => {
      ro.disconnect();
      clearInterval(wander);
      clearTimeout(timer.current);
    };
  }, []);

  const tap = () => {
    unlockAudio();
    sfx('boing');
    excited.current = true;
    setMood('happy');
    const lines = [`안녕! 나는 ${josa(pet.name, '아야').replace(/아$/, '이야')}`, '같이 놀자!', '너를 만나서 좋아!', '헤헤, 간지러워'];
    const line = lines[(Math.random() * lines.length) | 0]!;
    setBubble(line);
    say(line);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      excited.current = false;
      setMood('idle');
      setBubble('');
    }, 2200);
  };

  // 큰 펫도 방 밖으로 나가지 않게 합니다.
  const half = Math.min(roomWidth / 2, size * growth(pet).scale * 0.65);
  const at = Math.round(Math.max(half, Math.min(roomWidth - half, (roomWidth * x) / 100)));

  return (
    <div ref={ref} className="wanderer" style={{ translate: `calc(${at}px - 50%) 0`, transition: walked ? undefined : 'none' }}>
      {bubble && <p className="speech">{bubble}</p>}
      <button type="button" onClick={tap} aria-label={`${pet.name} 쓰다듬기`}>
        <PetView sprite={pet.sprite} face={pet.face} outfit={pet.outfit} mood={mood} size={Math.round(size * growth(pet).scale)} />
      </button>
      <span className="nametag">{pet.name}</span>
    </div>
  );
}

let lastWhisper = -1e9;

/** 펫이 가끔 하고 싶은 놀이를 속삭입니다. 누르면 바로 그 놀이로 갑니다. */
function Whisper({ pet, onOpen }: { pet: Pet; onOpen: (r: Route) => void }) {
  const { repo, settings } = useApp();
  const [idea, setIdea] = useState<Idea | null>(null);
  useEffect(() => {
    let alive = true;
    const ids: ReturnType<typeof setTimeout>[] = [];
    void Promise.all([repo.listArtworks(), repo.listBooks()]).then(([arts, books]) => {
      if (!alive) return;
      const first = (Math.random() * 20) | 0;
      // 한 번 머무는 동안 세 번까지만, 조르지 않습니다.
      [2500, 40_000, 90_000].forEach((at, i) => {
        ids.push(setTimeout(() => {
          if (performance.now() - lastWhisper < 35_000) return; // 홈에 자주 들러도 되풀이하지 않습니다.
          lastWhisper = performance.now();
          const next = suggest({ pet, artworks: arts.length, books: books.length, friends: settings.friends, hour: new Date().getHours() }, first + i);
          setIdea(next);
          say(next.text);
        }, at));
        ids.push(setTimeout(() => setIdea(null), at + 12_000));
      });
    });
    return () => {
      alive = false;
      ids.forEach(clearTimeout);
    };
  }, [pet.id]);
  if (!idea) return null;
  const route: Route = {
    draw: { name: 'drawMenu' as const }, care: { name: 'care' as const, petId: pet.id }, house: { name: 'house' as const },
    dress: { name: 'dress' as const, petId: pet.id }, story: { name: 'storyNew' as const }, books: { name: 'books' as const },
    world: { name: 'world' as const, world: idea.world ?? 'sea', petId: pet.id },
  }[idea.to];
  return (
    <button type="button" className="whisper" aria-label={`${pet.name}의 생각: ${idea.text}`} onClick={() => onOpen(route)}>
      <b>{idea.emoji}</b>
      <span>{idea.text}</span>
    </button>
  );
}
