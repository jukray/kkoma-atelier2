// 부모 메뉴: 보호자 확인 후 설정·관리.
import { useEffect, useState } from 'react';
import { useApp } from '../app/context';
import { Btn, Header } from '../components/ui';
import { exportBackup, importBackup } from '../data/backup';
import type { Artwork, Pet } from '../domain/types';
import { dataUrlToBlob, safeName, saveFile, type SaveOutcome } from '../services/files';

const WORDS = ['여섯', '일곱', '여덟', '아홉'];
const outcomeText: Record<SaveOutcome, string> = { saved: '저장했어요.', cancelled: '저장을 취소했어요.', failed: '이 환경에서는 저장할 수 없어요.' };

export function ParentScreen() {
  const [open, setOpen] = useState(false);
  const { go } = useApp();
  return (
    <div className="screen parent">
      <Header title="부모 메뉴" onBack={() => go({ name: 'home' })} />
      {open ? <Panel /> : <Gate onPass={() => setOpen(true)} />}
    </div>
  );
}

export function Gate({ onPass }: { onPass: () => void }) {
  const make = () => [6 + ((Math.random() * 4) | 0), 6 + ((Math.random() * 4) | 0)] as const;
  const [q, setQ] = useState(make);
  const [value, setValue] = useState('');
  const [wrong, setWrong] = useState(false);
  const press = (k: string) => {
    setWrong(false);
    if (k === '⌫') return setValue((v) => v.slice(0, -1));
    const next = (value + k).slice(0, 2);
    setValue(next);
    if (next.length === 2) {
      if (Number(next) === q[0] * q[1]) onPass();
      else {
        setWrong(true);
        setValue('');
        setQ(make());
      }
    }
  };
  return (
    <div className="scroll center-col">
      <p className="hint">보호자 확인: 아래 문제의 답을 눌러 주세요</p>
      <p className="question" data-a={q[0]} data-b={q[1]}>{WORDS[q[0] - 6]} 곱하기 {WORDS[q[1] - 6]}</p>
      <p className="answer" aria-live="polite">{value || (wrong ? '다시 해 주세요' : '　')}</p>
      <div className="keypad">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '⌫'].map((k, i) =>
          k ? <button key={i} type="button" className="btn" onClick={() => press(k)}>{k}</button> : <span key={i} />,
        )}
      </div>
    </div>
  );
}

function Panel() {
  const { repo, sync, settings, update, reloadSettings, go } = useApp();
  const [newName, setNewName] = useState('');
  const [arts, setArts] = useState<Artwork[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [books, setBooks] = useState<{ id: string; title: string }[]>([]);
  const [confirm, setConfirm] = useState('');
  const [note, setNote] = useState('');
  const refresh = async () => {
    setArts(await repo.listArtworks());
    setPets(await repo.listPets());
    setBooks(await repo.listBooks());
  };
  useEffect(() => void refresh(), []);

  const twice = (key: string, run: () => void | Promise<void>) => {
    if (confirm !== key) return setConfirm(key);
    setConfirm('');
    void run();
  };

  const savePicture = async (a: Artwork) => {
    const url = (await repo.getImage(a.id)) ?? a.thumb;
    const ext = url.startsWith('data:image/png') ? 'png' : 'jpg';
    setNote(outcomeText[await saveFile(`${safeName(a.name)}.${ext}`, dataUrlToBlob(url))]);
  };
  const backup = async () => {
    const json = JSON.stringify(await exportBackup(repo));
    const date = new Date().toISOString().slice(0, 10);
    setNote(outcomeText[await saveFile(`kkoma-backup-${date}.json`, new Blob([json], { type: 'application/json' }))]);
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const r = await importBackup(repo, JSON.parse(await file.text()));
      await reloadSettings();
      await refresh();
      setNote(`그림 ${r.artworks}개, 펫 ${r.pets}마리를 가져왔어요.`);
    } catch {
      setNote('꼬마 아틀리에 백업 파일이 아니에요.');
    }
  };

  const used = Math.floor(settings.usage.seconds / 60);

  return (
    <div className="scroll px-4 pb-8">
      {note && <p className="note" role="status">{note}</p>}
      {!repo.persistent && <p className="note warn">이 브라우저에서는 저장이 유지되지 않아요. 앱을 닫기 전에 백업해 주세요.</p>}

      <section className="panel">
        <h2>아이 프로필</h2>
        {sync ? (
          <>
            <p>
              <b>{settings.childName}</b> 이름으로 클라우드에 저장해요. 다른 기기에서도 같은 이름을 넣으면 이어서 할 수 있어요.
            </p>
            <p className="muted">{sync.status === 'saved' ? '모두 저장됐어요.' : sync.status === 'offline' ? `연결되지 않아 ${sync.pending}개가 대기 중이에요.` : '저장하는 중이에요.'}</p>
            <Btn onClick={() => void sync.sync()} label="지금 동기화" show className="wide" />
            <label htmlFor="child-name">다른 이름으로 바꾸기</label>
            <input id="child-name" className="field" value={newName} maxLength={20} onChange={(e) => setNewName(e.target.value)} />
            <button type="button" className="mini" disabled={!newName.trim()} onClick={() => twice('rename', async () => {
              if (await sync.connect(newName)) { await reloadSettings(); go({ name: 'home' }); } else setNote('인터넷에 연결한 뒤 다시 해 주세요.');
            })}>{confirm === 'rename' ? '한 번 더 누르면 바꿔요' : '이름 바꾸기'}</button>
          </>
        ) : (
          <>
            <label htmlFor="child-name">별명</label>
            <input id="child-name" className="field" value={settings.childName} maxLength={10} onChange={(e) => update({ childName: e.target.value })} />
            <p className="muted">클라우드 저장이 아직 설정되지 않아 이 기기에만 저장해요.</p>
          </>
        )}
      </section>

      <section className="panel">
        <h2>소리와 음성</h2>
        <label className="check"><input id="set-sfx" type="checkbox" checked={settings.sfx} onChange={(e) => update({ sfx: e.target.checked })} /> 효과음</label>
        <label className="check"><input id="set-voice" type="checkbox" checked={settings.voice} onChange={(e) => update({ voice: e.target.checked })} /> 음성 안내</label>
        <label htmlFor="voice-rate">말하는 빠르기</label>
        <input id="voice-rate" type="range" min={0.6} max={1.3} step={0.05} value={settings.voiceRate} onChange={(e) => update({ voiceRate: Number(e.target.value) })} />
      </section>

      <section className="panel">
        <h2>이용 시간</h2>
        <p>오늘 {used}분 사용했어요.</p>
        <div className="chips">
          {[0, 10, 20, 30, 60].map((m) => (
            <button key={m} type="button" className={`chip ${settings.dailyLimitMin === m ? 'chip-on' : ''}`} onClick={() => update({ dailyLimitMin: m })}>{m ? `하루 ${m}분` : '제한 없음'}</button>
          ))}
        </div>
        <Btn onClick={() => update((s) => ({ usage: { ...s.usage, seconds: 0 } }))} label="오늘 시간 다시 세기" show className="wide mt-2" />
      </section>

      <section className="panel">
        <h2>그림 관리 ({arts.length})</h2>
        <ul>
          {arts.map((a) => (
            <li key={a.id} className="managerow">
              <img src={a.thumb} alt="" />
              <span>{a.name || '그리던 그림'}<small>{new Date(a.createdAt).toLocaleDateString('ko-KR')}</small></span>
              <button type="button" className="mini" onClick={() => void savePicture(a)}>이미지 저장</button>
              <button type="button" className="mini danger" onClick={() => twice(`a${a.id}`, async () => { await repo.deleteArtwork(a.id); await refresh(); })}>{confirm === `a${a.id}` ? '한 번 더' : '삭제'}</button>
            </li>
          ))}
        </ul>
        <h2>펫 관리 ({pets.length})</h2>
        <ul>
          {pets.map((p) => (
            <li key={p.id} className="managerow">
              <img src={p.sprite} alt="" />
              <span>{p.name}<small>돌봄 {Object.values(p.care).reduce((x, y) => x + y, 0)}번</small></span>
              <button type="button" className="mini danger" onClick={() => twice(`p${p.id}`, async () => { await repo.deletePet(p.id); await refresh(); })}>{confirm === `p${p.id}` ? '한 번 더' : '삭제'}</button>
            </li>
          ))}
        </ul>
              </section>

      <section className="panel">
          <h2>동화책 관리</h2>
          {books.length === 0 && <p className="muted">아직 동화책이 없어요.</p>}
          {books.map((b) => (
            <div key={b.id} className="managerow">
              <span>{b.title}</span>
              <button type="button" className="mini danger" onClick={() => twice(`b${b.id}`, async () => { await repo.deleteBook(b.id); await refresh(); })}>{confirm === `b${b.id}` ? '한 번 더' : '삭제'}</button>
            </div>
          ))}
        </section>

        <section className="panel">
        <h2>데이터 백업</h2>
        <p className="muted">그림, 획 데이터, 펫을 파일 하나로 저장합니다.</p>
        <Btn onClick={() => void backup()} label="백업 파일 저장" show className="wide" />
        <label className="btn wide filebtn" htmlFor="restore">백업 가져오기<input id="restore" type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></label>
      </section>

      <section className="panel">
        <h2>개인정보</h2>
        <p>{sync ? '그림, 펫, 동화책, 녹음은 이 기기와 직접 만든 Supabase 저장소에 보관해요. 비밀번호가 없어 이름을 아는 사람은 볼 수 있어요. "모두 지우기"는 다른 기기에서도 지워져요.' : '그림, 별명, 펫은 이 기기의 브라우저에만 저장해요.'} 광고, 결제, 채팅은 없어요.</p>
        <button type="button" className="mini danger" onClick={() => twice('all', async () => { await repo.clearAll(); await reloadSettings(); go({ name: 'home' }); })}>
          {confirm === 'all' ? '정말 모두 지울게요' : '모든 데이터 지우기'}
        </button>
      </section>
    </div>
  );
}
