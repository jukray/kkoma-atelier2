// 그림 완성: 축하 + 이름 붙이기
import { useEffect, useState } from 'react';
import { useApp } from '../app/context';
import { Icon } from '../components/icons';
import { Btn, Confetti, Header } from '../components/ui';
import { templateById } from '../content/templates';
import type { Artwork, CategoryId } from '../domain/types';
import { sfx } from '../services/audio';
import { say } from '../services/speech';

const NAMES: Partial<Record<CategoryId, string[]>> = {};
const FREE_NAMES = ['나의 첫 번째 그림', '용용이', '바다 친구', '무지개'];

export function CompleteScreen({ artworkId }: { artworkId: string }) {
  const { repo, go } = useApp();
  const [art, setArt] = useState<Artwork | null>(null);
  const [image, setImage] = useState('');
  const [name, setName] = useState('');
  const [chips, setChips] = useState<string[]>(FREE_NAMES);

  useEffect(() => {
    (async () => {
      const a = await repo.getArtwork(artworkId);
      if (!a) return go({ name: 'gallery' });
      const t = templateById(a.source.templateId);
      const list = t ? (NAMES[t.category] ?? t.names) : FREE_NAMES;
      setArt(a);
      setChips(list);
      setName(a.name && a.name !== t?.name && a.name !== '내 그림' ? a.name : list[0]!);
      setImage((await repo.getImage(a.id)) ?? a.thumb);
      sfx('fanfare');
      say('우와! 정말 멋진 그림이야! 이름을 지어 줄까?');
    })();
  }, [artworkId]);

  if (!art) return <div className="screen" />;

  const store = async () => {
    const next = { ...art, name: name.trim() || chips[0]!, updatedAt: Date.now() };
    await repo.saveArtwork(next);
    return next;
  };

  return (
    <div className="screen">
      <Confetti />
      <Header title="다 그렸어요!" onBack={() => void store().then(() => go({ name: 'home' }))} speak="이름을 고르고 친구로 만들어 보세요" />
      <div className="scroll center-col">
        <figure className="framed">{image && <img src={image} alt={name} />}</figure>
        <div className="chips center">
          {chips.map((c) => (
            <button key={c} type="button" className={`chip ${name === c ? 'chip-on' : ''}`} onClick={() => { sfx('tap'); setName(c); say(c); }}>{c}</button>
          ))}
        </div>
        <input id="art-name" className="nameinput" value={name} maxLength={20} aria-label="그림 이름" onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="foot">
        <button type="button" className="cta magic" onClick={() => void store().then((a) => go(a.petId ? { name: 'care', petId: a.petId } : { name: 'birth', artworkId: a.id }))}>
          <Icon name="sparkle" size={30} /> {art.petId ? '친구 만나러 가기' : '살아나라! 친구 만들기'}
        </button>
        <Btn onClick={() => void store().then(() => go({ name: 'gallery' }))} icon="gallery" label="보관함에 넣기" show className="wide" />
      </div>
    </div>
  );
}
