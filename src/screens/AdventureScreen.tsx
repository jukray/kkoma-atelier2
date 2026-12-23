// 모험: 경쟁·점수·실패 없이 돌아다니며 발견합니다.
import { useUi } from '../components/useUi';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/context';
import { ItemArt } from '../components/ItemArt';
import { PetView, type Mood } from '../components/PetView';
import { Scene } from '../components/Scene';
import { Btn, Confetti, Header } from '../components/ui';
import { itemById, nextReward } from '../content/items';
import { WORLDS, worldById, type GameId, type World, type WorldId } from '../content/worlds';
import { levelOf, nextLevel } from '../domain/difficulty';
import { growth } from '../domain/growth';
import { GameDialog } from '../games';
import { shuffle } from '../games/util';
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
  const ui = useUi();
  const { repo, settings, update, go } = useApp();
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

  const finishGame = (mistakes: number) => {
    const played = game!;
    setGame(null);
    update((st) => ({ skill: { ...st.skill, [played]: nextLevel(levelOf(st.skill, played), mistakes) } }));
    give();
    setMood('happy');
    talk('정말 재미있었어!');
    later(2200, () => setMood('idle'));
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
            <PetView sprite={pet.sprite} face={pet.face} outfit={pet.outfit} mood={mood} size={ui((ui(100) > 100 ? 180 : 130) * growth(pet).scale)} />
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

      {game && <GameDialog id={game} world={world} level={levelOf(settings.skill, game)} onClose={() => setGame(null)} onDone={finishGame} />}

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
