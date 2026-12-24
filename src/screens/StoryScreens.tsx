// 나의 동화책: 만들기 → 읽기 → 보관함
import { useUi } from '../components/useUi';
import { useEffect, useRef, useState } from 'react';
import { useApp } from '../app/context';
import { PetView } from '../components/PetView';
import { Scene } from '../components/Scene';
import { Btn, Header } from '../components/ui';
import { WORLDS, type WorldId } from '../content/worlds';
import { newId, type Book, type BookPage, type Pet } from '../domain/types';
import { sfx, unlockAudio } from '../services/audio';
import { canRecord, playRecording, startRecording, stopPlayback } from '../services/recorder';
import { narrator, say } from '../services/speech';
import { localStoryWriter, THEMES, type ThemeId } from '../services/storyWriter';

function Illustration({ book, page, size }: { book: Book; page: BookPage; size: number }) {
  const ui = useUi();
  return (
    <div className="illust">
      <Scene world={page.world} spot={page.spot} night={page.night} />
      {page.props.map((p, i) => <span key={i} className={`prop p${i}`}>{p}</span>)}
      <div className="hero">
        <PetView sprite={book.hero.sprite} face={book.hero.face} outfit={book.hero.outfit} mood={page.mood} size={ui(size)} />
      </div>
    </div>
  );
}

export function StoryMaker() {
  const { repo, go } = useApp();
  const [pets, setPets] = useState<Pet[] | null>(null);
  const [pet, setPet] = useState<Pet | null>(null);
  const [world, setWorld] = useState<WorldId | null>(null);
  const [theme, setTheme] = useState<ThemeId | null>(null);
  const [picks, setPicks] = useState<number[]>([]);
  const [title, setTitle] = useState('');
  const saving = useRef(false);

  useEffect(() => {
    repo.listPets().then((l) => {
      setPets(l);
      if (l.length === 1) setPet(l[0]!);
    });
  }, []);

  const questions = world && theme ? localStoryWriter.questions({ world, theme }) : [];
  const step = !pet ? 'pet' : !world ? 'world' : !theme ? 'theme' : picks.length < questions.length ? 'ask' : 'title';
  const ask = step === 'pet' ? '누가 주인공일까요?' : step === 'world' ? '어디로 갈까요?' : step === 'theme' ? '어떤 이야기일까요?' : step === 'ask' ? questions[picks.length]!.ask : '제목을 정해요';

  useEffect(() => {
    if (pets?.length) say(ask);
    if (step === 'title') setTitle(localStoryWriter.title({ petName: pet!.name, world: world!, theme: theme!, picks }));
  }, [ask, pets?.length]);

  const back = () => {
    if (picks.length) setPicks(picks.slice(0, -1));
    else if (theme) setTheme(null);
    else if (world) setWorld(null);
    else if (pet && pets!.length > 1) setPet(null);
    else go({ name: 'home' });
  };

  const save = async (hero: Pet, w: WorldId, t: ThemeId, answers: number[], name = '') => {
    if (saving.current) return;
    saving.current = true;
    const req = { petName: hero.name, world: w, theme: t, picks: answers, seed: (Math.random() * 1e9) | 0 };
    const book: Book = {
      id: newId('book'), createdAt: Date.now(), title: name.trim() || localStoryWriter.title(req),
      hero: { petId: hero.id, name: hero.name, sprite: hero.sprite, face: hero.face, outfit: { ...hero.outfit } },
      pages: localStoryWriter.write(req),
    };
    await repo.saveBook(book);
    sfx('fanfare');
    go({ name: 'read', bookId: book.id });
  };
  const make = () => save(pet!, world!, theme!, picks, title);

  /** 장소, 주제, 선택지를 모두 뽑아 바로 만듭니다. */
  const surprise = async () => {
    unlockAudio();
    const any = <T,>(a: readonly T[]) => a[(Math.random() * a.length) | 0]!;
    const hero = pet ?? any(pets!);
    const w = any(WORLDS).id;
    const t = any(THEMES).id;
    await save(hero, w, t, localStoryWriter.questions({ world: w, theme: t }).map((q) => (Math.random() * q.choices.length) | 0));
  };

  const choose = (label: string, fn: () => void) => () => {
    unlockAudio();
    sfx('pop');
    say(label);
    fn();
  };

  return (
    <div className="screen">
      <Header title="나의 동화책" onBack={back} speak={ask} />
      {pets?.length === 0 ? (
        <div className="scroll center-col">
          <p className="hint">동화책의 주인공이 될 친구가 필요해요</p>
          <button type="button" className="cta" onClick={() => go({ name: 'drawMenu' })}>그림 그려서 친구 만들기</button>
        </div>
      ) : (
        <div className="scroll center-col">
          <h2 className="question">{ask}</h2>
          {step === 'pet' && (
            <div className="grid-cards w-full">
              {pets?.map((p) => (
                <button key={p.id} type="button" className="card" onClick={choose(p.name, () => setPet(p))}>
                  <img src={p.sprite} alt="" />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          )}
          {step === 'pet' || step === 'title' ? null : <p className="muted">{step === 'world' ? `${WORLDS.length}곳 중에서 골라요` : ''}</p>}
          {step === 'world' && (
            <div className="pickgrid">
              {WORLDS.map((w) => (
                <button key={w.id} type="button" className="pick tall" style={{ background: w.color }} onClick={choose(w.name, () => setWorld(w.id))}><b>{w.emoji}</b>{w.name}</button>
              ))}
            </div>
          )}
          {step === 'theme' && (
            <div className="pickgrid">
              {THEMES.map((t) => (
                <button key={t.id} type="button" className="pick tall" onClick={choose(t.name, () => setTheme(t.id))}><b>{t.emoji}</b>{t.name}</button>
              ))}
            </div>
          )}
          {step === 'ask' && questions[picks.length]!.choices.map((c, i) => (
            <button key={c.label} type="button" className="pick tall" onClick={choose(c.label, () => setPicks([...picks, i]))}><b>{c.emoji}</b>{c.label}</button>
          ))}
          {step === 'pet' && pets && pets.length > 0 && (
            <button type="button" className="cta magic" onClick={() => void surprise()}>🎲 깜짝 동화책</button>
          )}
          {step === 'world' && <button type="button" className="cta magic" onClick={() => void surprise()}>🎲 깜짝 동화책</button>}
          {step === 'title' && (
            <>
              <input className="nameinput" aria-label="동화책 제목" value={title} maxLength={40} onChange={(e) => setTitle(e.target.value)} />
              <button type="button" className="cta magic" onClick={() => void make()}>📖 책 만들기</button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function BookReader({ bookId }: { bookId: string }) {
  const { repo, go, settings } = useApp();
  const [studio, setStudio] = useState(false);
  const [recording, setRecording] = useState<{ stop(): Promise<string> } | null>(null);
  const [mine, setMine] = useState('');
  const [saved, setSaved] = useState(0);
  const [note, setNote] = useState('');
  const [book, setBook] = useState<Book | null>(null);
  const [page, setPage] = useState(-1);
  const swipe = useRef(0);

  useEffect(() => {
    repo.listBooks().then((l) => {
      const b = l.find((x) => x.id === bookId);
      if (b) setBook(b);
      else go({ name: 'books' });
    });
  }, [bookId]);

  const text = !book ? '' : page < 0 ? book.title : page >= book.pages.length ? '끝. 재미있었나요?' : book.pages[page]!.text;
  // 부모 녹음이 있으면 그 목소리로, 없으면 앱에 넣은 목소리로 읽습니다.
  const recKey = `rec:${bookId}:${page}`;
  const read = async () => {
    narrator.stop();
    stopPlayback();
    const rec = await repo.getImage(recKey);
    setMine(rec ?? '');
    if (!settings.voice || studio) return;
    if (!rec || !(await playRecording(rec))) say(text, page < 0 ? '내가 만든 동화책이에요' : undefined);
  };
  useEffect(() => {
    if (text) void read();
    return stopPlayback;
  }, [text, studio, saved]);
  if (!book) return <div className="screen" />;

  const toggleRecord = async () => {
    unlockAudio();
    if (recording) {
      const data = await recording.stop();
      setRecording(null);
      await repo.saveImage(recKey, data);
      setSaved((n) => n + 1);
      setNote('녹음했어요.');
      return;
    }
    narrator.stop();
    stopPlayback();
    try {
      setRecording(await startRecording());
      setNote('천천히 읽어 주세요.');
    } catch {
      setNote('마이크를 쓸 수 없어요. 브라우저의 마이크 허용을 확인해 주세요.');
    }
  };

  const turn = (d: number) => {
    if (recording) return;
    const next = Math.max(-1, Math.min(book.pages.length, page + d));
    if (next === page) return;
    unlockAudio();
    sfx('tap');
    setPage(next);
  };

  return (
    <div className="screen reader">
      <Header title={book.title} onBack={() => { if (!recording) go({ name: 'books' }); }}>
        {canRecord() && (
          <button type="button" className={`btn h-12 w-12 shrink-0 ${studio ? 'btn-on' : ''}`} aria-label="목소리 녹음" aria-pressed={studio} disabled={!!recording} onClick={() => { sfx('tap'); setNote(''); setStudio(!studio); }}>🎙️</button>
        )}
        <Btn onClick={() => void read()} icon="speaker" label="다시 듣기" className="h-12 w-12 shrink-0" />
      </Header>
      <div
        key={page}
        className="bookpage"
        onPointerDown={(e) => (swipe.current = e.clientX)}
        onPointerUp={(e) => {
          const d = e.clientX - swipe.current;
          if (Math.abs(d) > 40) turn(d < 0 ? 1 : -1);
        }}
      >
        {page < 0 || page >= book.pages.length ? (
          <>
            <Illustration book={book} page={{ ...book.pages[page < 0 ? 0 : book.pages.length - 1]!, props: [], mood: 'happy' }} size={180} />
            <p className="booktext big">{page < 0 ? book.title : '끝'}</p>
          </>
        ) : (
          <>
            <Illustration book={book} page={book.pages[page]!} size={150} />
            <p className="booktext">{book.pages[page]!.text}</p>
          </>
        )}
      </div>
      {studio && (
        <div className="studiobar">
          <button type="button" className={`mini ${recording ? 'danger' : ''}`} onClick={() => void toggleRecord()}>{recording ? '⏹ 녹음 끝내기' : mine ? '⏺ 다시 녹음' : '⏺ 이 쪽 녹음'}</button>
          {mine && !recording && <button type="button" className="mini" onClick={() => { unlockAudio(); void playRecording(mine); }}>▶ 듣기</button>}
          {mine && !recording && <button type="button" className="mini" onClick={() => void repo.deleteImage(recKey).then(() => { setSaved((n) => n + 1); setNote('지웠어요.'); })}>지우기</button>}
          <span className="muted" role="status">{note}</span>
        </div>
      )}
      <div className="travelbar">
        <Btn onClick={() => turn(-1)} icon="back" label="이전 쪽" disabled={page < 0} className="h-14 w-14" />
        {page >= book.pages.length ? (
          <button type="button" className="cta" onClick={() => setPage(-1)}>처음부터</button>
        ) : (
          <span className="dots">{book.pages.map((_, i) => <i key={i} className={i === page ? 'on' : ''} />)}</span>
        )}
        <Btn onClick={() => turn(1)} icon="next" label="다음 쪽" disabled={page >= book.pages.length} className="h-14 w-14" />
      </div>
    </div>
  );
}

export function Bookshelf() {
  const { repo, go } = useApp();
  const [books, setBooks] = useState<Book[] | null>(null);
  useEffect(() => {
    repo.listBooks().then(setBooks);
    say('내가 만든 동화책이에요');
  }, []);
  return (
    <div className="screen">
      <Header title="동화책 보관함" onBack={() => go({ name: 'home' })} speak="읽고 싶은 책을 눌러 보세요" />
      <div className="scroll">
        <div className="shelf">
          {books?.map((b, i) => (
            <button key={b.id} type="button" className="bookcover" style={{ background: ['#ffb3a7', '#a8d8ff', '#b8e6b0', '#d9c8ff'][i % 4] }} onClick={() => { unlockAudio(); sfx('pop'); go({ name: 'read', bookId: b.id }); }}>
              <img src={b.hero.sprite} alt="" />
              <span>{b.title}</span>
            </button>
          ))}
        </div>
        {books?.length === 0 && <p className="hint">아직 동화책이 없어요</p>}
      </div>
      <div className="foot">
        <button type="button" className="cta magic" onClick={() => go({ name: 'storyNew' })}>📖 새 동화책 만들기</button>
      </div>
    </div>
  );
}
