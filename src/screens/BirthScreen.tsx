// 그림이 펫으로 태어나는 과정: 눈 알려주기 → 마법 → 이름
import { uiScale } from '../components/useUi';
import { useEffect, useRef, useState } from 'react';
import { loadEngine, newPet } from '../app/artworks';
import { useApp } from '../app/context';
import { Icon } from '../components/icons';
import { PetView } from '../components/PetView';
import { Btn, Confetti, Header, josa } from '../components/ui';
import { templateById } from '../content/templates';
import type { Artwork, FaceSpec, Pt } from '../domain/types';
import { sfx, unlockAudio } from '../services/audio';
import { buildFace, stickerRigger } from '../services/petRigger';
import { say } from '../services/speech';

interface Prepared {
  art: Artwork;
  image: string;
  sprite: HTMLCanvasElement;
  url: string;
  r: Record<'own' | 'sticker', number>;
}

type Phase = 'eyes' | 'magic' | 'name';

export function BirthScreen({ artworkId }: { artworkId: string }) {
  const { repo, go, update } = useApp();
  const [data, setData] = useState<Prepared | null>(null);
  const [phase, setPhase] = useState<Phase>('eyes');
  const [eyes, setEyes] = useState<[Pt, Pt]>([[0.4, 0.4], [0.6, 0.4]]);
  const [style, setStyle] = useState<FaceSpec['style']>('sticker');
  const [face, setFace] = useState<FaceSpec | null>(null);
  const [name, setName] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const dragging = useRef<number | null>(null);
  const saving = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const art = await repo.getArtwork(artworkId);
      if (!art) return go({ name: 'gallery' });
      if (art.petId && (await repo.getPet(art.petId))) return go({ name: 'care', petId: art.petId });
      const image = (await repo.getImage(art.id)) ?? art.thumb;
      const engine = loadEngine(art, 'paint');
      const cut = stickerRigger.cutout(engine);
      const t = templateById(art.source.templateId);
      const width = cut.toLogical([1, 0])[0] - cut.toLogical([0, 0])[0];
      const clamp = (v: number) => Math.max(0.035, Math.min(0.085, v));
      const r = {
        own: Math.max(0.02, Math.min(0.14, (t?.eyeR ?? 18) / width)),
        sticker: clamp(Math.max(t?.eyeR ?? 30, 30) / width),
      };
      if (!alive) return;
      engine.dispose();
      const spots = t ? (t.eyes ?? t.face) : null;
      if (spots) setEyes([cut.toSprite(spots[0]), cut.toSprite(spots[1])]);
      setStyle(t?.eyes ? 'own' : 'sticker');
      setName(art.name || '친구');
      setData({ art, image, sprite: cut.sprite, url: cut.sprite.toDataURL('image/png'), r });
      say(t?.eyes ? '눈이 있는 곳에 반짝이를 올려 주세요' : '눈은 어디에 붙일까요? 반짝이를 옮겨 보세요');
    })();
    return () => {
      alive = false;
    };
  }, [artworkId]);

  if (!data) return <div className="screen center"><div className="saving"><Icon name="sparkle" size={64} className="spin" /></div></div>;

  const at = (e: React.PointerEvent): Pt => {
    const r = box.current!.getBoundingClientRect();
    return [Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)), Math.max(0, Math.min(1, (e.clientY - r.top) / r.height))];
  };
  const moveEye = (i: number, p: Pt) => setEyes((old) => (i === 0 ? [p, old[1]] : [old[0], p]));

  const magic = () => {
    unlockAudio();
    const [a, b] = [...eyes].sort((x, y) => x[0] - y[0]) as [Pt, Pt];
    setFace(buildFace(data.sprite, a, b, data.r[style], style));
    setPhase('magic');
    sfx('sparkle');
    say('하나, 둘, 셋, 살아나라!');
    setTimeout(() => sfx('sparkle'), 900);
    setTimeout(() => {
      setPhase('name');
      sfx('fanfare');
      say(`짜잔! ${josa(data.art.name || '친구', '이가')} 태어났어요. 이름을 불러 줄까요?`);
    }, 3000);
  };

  const hello = async () => {
    if (saving.current || !face) return;
    saving.current = true;
    const pet = newPet(data.art, name.trim() || data.art.name || '친구', data.url, face);
    await repo.savePet(pet);
    await repo.saveArtwork({ ...data.art, petId: pet.id, updatedAt: Date.now() });
    update({ activePetId: pet.id });
    go({ name: 'care', petId: pet.id });
  };

  const ratio = data.sprite.width / data.sprite.height;

  return (
    <div className={`screen birth birth-${phase}`}>
      <Header title={phase === 'name' ? '태어났어요!' : '친구 만들기'} onBack={() => go({ name: 'gallery' })} />

      {phase === 'eyes' && (
        <>
          <div className="scroll center-col">
            <p className="hint">👆 반짝이를 끌어서 눈 자리에 놓아요</p>
            <div
              ref={box}
              className="eyebox"
              style={{ aspectRatio: String(ratio), width: `min(86vw, ${Math.round(48 * ratio)}dvh, 26.25rem)` }}
              onPointerDown={(e) => {
                const p = at(e);
                const d = eyes.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1]));
                const i = d[0]! <= d[1]! ? 0 : 1;
                dragging.current = i;
                e.currentTarget.setPointerCapture(e.pointerId);
                moveEye(i, p);
                sfx('tap');
              }}
              onPointerMove={(e) => dragging.current !== null && moveEye(dragging.current, at(e))}
              onPointerUp={() => (dragging.current = null)}
              onPointerCancel={() => (dragging.current = null)}
            >
              <img src={data.url} alt="내 그림" draggable={false} />
              {eyes.map((e, i) => (
                <i key={i} className={`eyemark ${style}`} style={{ left: `${e[0] * 100}%`, top: `${e[1] * 100}%`, width: `${data.r[style] * 260}%` }} />
              ))}
            </div>
            <div className="row">
              <Btn onClick={() => { setStyle('own'); say('내가 그린 눈을 쓸게요'); }} icon="eye" label="내가 그린 눈" show active={style === 'own'} className="wide" />
              <Btn onClick={() => { setStyle('sticker'); say('눈을 붙여 줄게요'); }} icon="plus" label="눈 붙이기" show active={style === 'sticker'} className="wide" />
            </div>
          </div>
          <div className="foot">
            <button type="button" className="cta magic" onClick={magic}><Icon name="wand" size={32} /> 살아나라, 짠!</button>
          </div>
        </>
      )}

      {phase === 'magic' && (
        <div className="stagebox">
          <img className="paperout" src={data.image} alt="" />
          <div className="rays" />
          <img className="rise" src={data.url} alt="" />
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className="birthspark" style={{ ['--a' as string]: `${i * 26}deg`, animationDelay: `${(i % 7) * 0.18}s` }}>
              <Icon name="sparkle" size={18 + (i % 3) * 8} />
            </span>
          ))}
        </div>
      )}

      {phase === 'name' && face && (
        <>
          <Confetti count={40} />
          <div className="scroll center-col">
            <PetView sprite={data.url} face={face} mood="happy" size={Math.min(230 * uiScale(), window.innerWidth * 0.55)} />
            <p className="hint">이름이 뭐예요?</p>
            <input id="pet-name" className="nameinput" value={name} maxLength={12} aria-label="펫 이름" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="foot">
            <button type="button" className="cta" onClick={() => void hello()}><Icon name="heart" size={30} /> 안녕, 반가워!</button>
          </div>
        </>
      )}
    </div>
  );
}
