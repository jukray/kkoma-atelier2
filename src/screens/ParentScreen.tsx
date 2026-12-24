// 부모 메뉴: 보호자 확인 후 설정·관리.
import { useEffect, useState } from 'react';
import { useApp } from '../app/context';
import { Btn, Header } from '../components/ui';
import { clearProblems, problems } from '../core/errors';
import { exportBackup, importBackup } from '../data/backup';
import type { Artwork, Pet } from '../domain/types';
import { unlockAudio } from '../services/audio';
import { narrator, say } from '../services/speech';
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
  const { repo, usage, settings, update, reloadSettings, go } = useApp();
  const [log, setLog] = useState(problems);
  const [credit, setCredit] = useState('');
  useEffect(() => void narrator.credit().then(setCredit), []);
  const installed = matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone;
  const [arts, setArts] = useState<Artwork[]>([]);
  const [pets, setPets] = useState<Pet[]>([]);
  const [books, setBooks] = useState<{ id: string; title: string }[]>([]);
  const [confirm, setConfirm] = useState('');
  const [note, setNote] = useState('');
  const [ready, setReady] = useState<{ name: string; blob: Blob } | null>(null);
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
  // 아이폰의 공유 창은 버튼을 누른 직후에만 열려서, 파일 만들기와 저장을 나눕니다.
  const backup = async () => {
    setNote('파일을 만드는 중이에요.');
    const json = JSON.stringify(await exportBackup(repo));
    const date = new Date().toLocaleDateString('sv-SE');
    const name = settings.childName ? safeName(settings.childName) : '작업실';
    setReady({ name: `꼬마아틀리에_${name}_${date}.json`, blob: new Blob([json], { type: 'application/json' }) });
    setNote('파일이 준비됐어요. "파일 저장하기"를 눌러 주세요.');
  };
  const share = async () => {
    if (!ready) return;
    const outcome = await saveFile(ready.name, ready.blob);
    if (outcome === 'saved') update({ backedUpAt: Date.now() });
    setNote(outcomeText[outcome]);
    setReady(null);
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      const r = await importBackup(repo, JSON.parse(await file.text()));
      await reloadSettings();
      await refresh();
      setReady(null);
      setNote(`그림 ${r.artworks}개, 펫 ${r.pets}마리를 가져왔어요.`);
    } catch {
      setNote('꼬마 아틀리에 백업 파일이 아니에요.');
    }
  };

  const [used, setUsed] = useState(() => Math.floor(usage.seconds / 60));
  const safeAgo = settings.backedUpAt ? Math.floor((Date.now() - settings.backedUpAt) / 86_400_000) : -1;

  return (
    <div className="scroll px-4 pb-8">
      {note && <p className="note" role="status">{note}</p>}
      {!repo.persistent && <p className="note warn">이 브라우저에서는 저장이 유지되지 않아요. 앱을 닫기 전에 백업해 주세요.</p>}

      <section className="panel">
        <h2>저장하고 다른 기기로 옮기기</h2>
        <p>
          <b>{{ idb: '✅ 이 기기에 자동으로 저장하고 있어요.', local: '✅ 이 기기의 예비 저장소에 저장하고 있어요. 공간이 작아요.', memory: '⚠️ 지금은 저장이 안 돼요.' }[repo.storage]}</b>
        </p>
        <p className="muted">지금 저장된 것: 그림 {arts.length}개, 펫 {pets.length}마리, 동화책 {books.length}권</p>
        {!installed && repo.persistent && (
          <p className="note warn">지금은 브라우저에서 열려 있어요. 아이폰 Safari는 오래 열지 않은 사이트의 저장 내용을 지울 수 있어요. 공유 버튼 → "홈 화면에 추가"로 설치해 쓰면 더 안전해요. 설치한 앱은 저장 공간이 따로라서, 먼저 아래에서 파일을 만들어 앱에서 가져와 주세요.</p>
        )}
        <p>{safeAgo < 0 ? '아직 파일로 보관한 적이 없어요.' : safeAgo === 0 ? '오늘 파일로 보관했어요.' : `${safeAgo}일 전에 파일로 보관했어요.`} 다른 기기로 옮기거나, 소중한 그림을 따로 보관하고 싶을 때 파일을 만드세요.</p>
        {ready ? (
          <Btn onClick={() => void share()} label="② 파일 저장하기" show className="wide btn-on" />
        ) : (
          <Btn onClick={() => void backup()} label="① 작업실 파일 만들기" show className="wide" />
        )}
        <label className="btn wide filebtn" htmlFor="restore">파일 가져오기<input id="restore" type="file" accept="application/json,.json" onChange={(e) => { void restore(e.target.files?.[0]); e.target.value = ''; }} /></label>
        <p className="muted">아이폰은 "파일에 저장"에서 iCloud Drive를 고르면 다른 애플 기기에서 바로 열 수 있어요.</p>
      </section>

      <section className="panel">
        <h2>아이 프로필</h2>
        <label htmlFor="child-name">별명 (실명 대신 별명을 권장해요)</label>
        <input id="child-name" className="field" value={settings.childName} maxLength={10} onChange={(e) => update({ childName: e.target.value })} />
      </section>

      <section className="panel">
        <h2>소리와 음성</h2>
        <label className="check"><input id="set-sfx" type="checkbox" checked={settings.sfx} onChange={(e) => update({ sfx: e.target.checked })} /> 효과음</label>
        <label className="check"><input id="set-voice" type="checkbox" checked={settings.voice} onChange={(e) => update({ voice: e.target.checked })} /> 음성 안내</label>
        <label className="check"><input id="set-music" type="checkbox" checked={settings.music} onChange={(e) => update({ music: e.target.checked })} /> 배경음악</label>
        <label htmlFor="voice-rate">말하는 빠르기</label>
        <input id="voice-rate" type="range" min={0.6} max={1.3} step={0.05} value={settings.voiceRate} onChange={(e) => update({ voiceRate: Number(e.target.value) })} />
        <button type="button" className="mini" onClick={() => { unlockAudio(); say('햇살 좋은 아침, 우리 친구는 기지개를 쭉 켰어요.'); }}>목소리 들어 보기</button>
        <p className="muted">안내와 동화 목소리는 AI({credit})가 만든 합성 음성이에요. 녹음에 없는 펫 이름은 "우리 친구"로, 직접 지은 책 제목은 "내가 만든 동화책이에요"로 읽어요.</p>
      </section>

      <section className="panel">
        <h2>이용 시간</h2>
        <p>오늘 {used}분 사용했어요.</p>
        <div className="chips">
          {[0, 10, 20, 30, 60].map((m) => (
            <button key={m} type="button" className={`chip ${settings.dailyLimitMin === m ? 'chip-on' : ''}`} onClick={() => update({ dailyLimitMin: m })}>{m ? `하루 ${m}분` : '제한 없음'}</button>
          ))}
        </div>
        <Btn onClick={() => { usage.reset(); setUsed(0); }} label="오늘 시간 다시 세기" show className="wide mt-2" />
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
        <h2>문제 기록</h2>
        {log.length === 0 ? <p className="muted">기록된 문제가 없어요.</p> : (
          <>
            <p className="muted">이 기기에만 남아 있어요. 고칠 때 이 내용을 복사해 보여 주세요.</p>
            <pre className="problems">{log.map((p) => `${new Date(p.at).toLocaleString('ko-KR')} [${p.where || '시작'}]\n${p.message}`).join('\n\n')}</pre>
            <button type="button" className="mini" onClick={() => { clearProblems(); setLog([]); }}>기록 지우기</button>
          </>
        )}
        <p className="muted">앱 버전 {process.env.APP_VERSION}</p>
      </section>

      <section className="panel">
        <h2>개인정보</h2>
        <p>그림, 별명, 펫은 이 기기의 브라우저에만 저장됩니다. 계정, 광고, 결제, 채팅이 없고 그림을 서버로 보내지 않습니다. 글꼴까지 앱에 들어 있어 다른 회사 서버에 접속하지 않습니다.</p>
        <button type="button" className="mini danger" onClick={() => twice('all', async () => { await repo.clearAll(); await reloadSettings(); go({ name: 'home' }); })}>
          {confirm === 'all' ? '정말 모두 지울게요' : '모든 데이터 지우기'}
        </button>
      </section>
    </div>
  );
}
