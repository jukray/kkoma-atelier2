// 처음 한 번, 아이 이름을 넣으면 그 이름의 작업실을 불러옵니다.
import { useState } from 'react';
import { useApp } from '../app/context';
import { Icon } from '../components/icons';

export function NameScreen({ onDone }: { onDone: () => void }) {
  const { sync } = useApp();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const start = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    const ok = await sync!.connect(name);
    setBusy(false);
    // 연결이 안 돼도 이 기기에서 놀 수 있고, 연결되면 올라갑니다.
    if (ok || failed) onDone();
    else setFailed(true);
  };

  return (
    <div className="screen">
      <form className="scroll center-col" onSubmit={start}>
        <Icon name="draw" size={120} />
        <h1 className="question">누구의 작업실인가요?</h1>
        <input className="nameinput" aria-label="아이 이름" placeholder="아이 이름" value={name} maxLength={20} autoComplete="off" onChange={(e) => { setName(e.target.value); setFailed(false); }} />
        <p className="hint">다른 기기에서도 같은 이름을 넣으면 이어서 할 수 있어요</p>
        {failed && <p className="note warn">지금은 저장소에 연결할 수 없어요. 한 번 더 누르면 먼저 시작해요.</p>}
        <button type="submit" className="cta" disabled={busy || !name.trim()}>{busy ? '불러오는 중' : '들어가기'}</button>
      </form>
    </div>
  );
}
