// 나의 그림 / 그림 자세히 / 나의 펫. 아이 화면에는 삭제가 없습니다.
import { useEffect, useState } from 'react';
import { useApp } from '../app/context';
import { Icon } from '../components/icons';
import { Header, josa } from '../components/ui';
import { newId, type Artwork, type Pet } from '../domain/types';
import { sfx } from '../services/audio';
import { say } from '../services/speech';

function Empty({ text }: { text: string }) {
  const { go } = useApp();
  return (
    <div className="scroll center-col">
      <Icon name="draw" size={120} />
      <p className="hint">{text}</p>
      <button type="button" className="cta" onClick={() => go({ name: 'drawMenu' })}><Icon name="pencil" size={30} /> 그림 그리러 가기</button>
    </div>
  );
}

export function Gallery() {
  const { repo, go } = useApp();
  const [list, setList] = useState<Artwork[] | null>(null);
  useEffect(() => {
    repo.listArtworks().then(setList);
    say('내가 그린 그림이에요');
  }, []);
  return (
    <div className="screen">
      <Header title="나의 그림" onBack={() => go({ name: 'home' })} speak="보고 싶은 그림을 눌러 보세요" />
      {list?.length === 0 && <Empty text="아직 그림이 없어요" />}
      <div className="scroll">
        <div className="grid-cards">
          {list?.map((a) => (
            <button key={a.id} type="button" className="card" onClick={() => { sfx('pop'); say(a.name || '그리던 그림', '내가 그린 그림이에요'); go({ name: 'artwork', artworkId: a.id }); }}>
              <img src={a.thumb} alt="" />
              <span>{a.name || '그리던 그림'}</span>
              {a.status === 'draft' && <em className="badge"><Icon name="pencil" size={22} /></em>}
              {a.petId && <em className="badge"><Icon name="pet" size={24} /></em>}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ArtworkDetail({ artworkId }: { artworkId: string }) {
  const { repo, go } = useApp();
  const [art, setArt] = useState<Artwork | null>(null);
  const [image, setImage] = useState('');
  useEffect(() => {
    (async () => {
      const a = await repo.getArtwork(artworkId);
      if (!a) return go({ name: 'gallery' });
      setArt(a);
      setImage((a.status === 'done' && (await repo.getImage(a.id))) || a.thumb);
    })();
  }, [artworkId]);
  if (!art) return <div className="screen" />;

  /** 원본은 그대로 두고 복사본을 색칠합니다. */
  const recolor = async () => {
    const copy: Artwork = { ...art, id: newId('art'), status: 'draft', petId: undefined, createdAt: Date.now(), updatedAt: Date.now() };
    await repo.saveArtwork(copy);
    go({ name: 'color', artworkId: copy.id });
  };

  return (
    <div className="screen">
      <Header title={art.name || '그리던 그림'} onBack={() => go({ name: 'gallery' })} speak={art.name} />
      <div className="scroll center-col">
        <figure className="framed"><img src={image} alt={art.name} /></figure>
      </div>
      <div className="foot">
        {art.status === 'draft' ? (
          <button type="button" className="cta" onClick={() => go(art.paintOps.length || art.source.mode === 'color' ? { name: 'color', artworkId: art.id } : { name: 'draw', artworkId: art.id, templateId: art.source.templateId })}>
            <Icon name="pencil" size={30} /> 이어서 하기
          </button>
        ) : (
          <>
            <button type="button" className="cta magic" onClick={() => go(art.petId ? { name: 'care', petId: art.petId } : { name: 'birth', artworkId: art.id })}>
              <Icon name="sparkle" size={30} /> {art.petId ? '친구 만나러 가기' : '친구로 만들기'}
            </button>
            <div className="row">
              <button type="button" className="btn wide" onClick={() => void recolor()}><Icon name="crayon" size={28} /><span>새로 색칠</span></button>
              <button type="button" className="btn wide" onClick={() => go({ name: 'complete', artworkId: art.id })}><Icon name="heart" size={28} /><span>이름 바꾸기</span></button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function PetList() {
  const { repo, go, update } = useApp();
  const [list, setList] = useState<Pet[] | null>(null);
  useEffect(() => {
    repo.listPets().then(setList);
  }, []);
  return (
    <div className="screen">
      <Header title="나의 펫" onBack={() => go({ name: 'home' })} speak="같이 놀 친구를 골라 보세요" />
      {list?.length === 0 && <Empty text="그림을 그려서 첫 친구를 만들어요" />}
      <div className="scroll">
        <div className="grid-cards">
          {list?.map((p) => (
            <button key={p.id} type="button" className="card petcard" onClick={() => { sfx('boing'); say(`${josa(p.name, '이가')} 왔어요`); update({ activePetId: p.id }); go({ name: 'care', petId: p.id }); }}>
              <img src={p.sprite} alt="" />
              <span>{p.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
