// 작업실 창문. 실제 시간과 계절에 따라 바깥 풍경이 바뀝니다.
import { FALLING, partOfDay, seasonOf } from '../domain/ambience';

export function RoomWindow({ small, asleep }: { small?: boolean; asleep?: boolean }) {
  const now = new Date();
  const part = asleep ? 'night' : partOfDay(now.getHours());
  const flake = FALLING[seasonOf(now.getMonth() + 1)];
  return (
    <div className={`window ${small ? 'small' : ''} sky-${part}`} aria-hidden="true">
      {part === 'night' ? <><i className="moon" /><i className="star s1" /><i className="star s2" /></> : <><i className="sun" /><i className="cloud c1" />{!small && <i className="cloud c2" />}</>}
      {flake && [0, 1, 2, 3].map((i) => <b key={i} className="flake" style={{ left: `${10 + i * 24}%`, animationDelay: `${-i * 1.7}s` }}>{flake}</b>)}
    </div>
  );
}
