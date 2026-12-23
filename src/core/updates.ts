// 새 버전이 받아지면, 아이가 홈에서 쉬고 있을 때 조용히 바꿔 줍니다.
import { pointer } from './ticker';

const CHECK_EVERY = 10 * 60_000;

export function watchUpdates(isSafe: () => boolean) {
  const sw = navigator.serviceWorker;
  if (!sw) return;
  let had = !!sw.controller;
  let waiting = 0;
  sw.addEventListener('controllerchange', () => {
    if (!had) {
      had = true; // 첫 설치는 새로고침이 필요 없습니다.
      return;
    }
    waiting ||= window.setInterval(() => {
      if (!isSafe() || performance.now() - pointer.at < 3000) return;
      clearInterval(waiting);
      location.reload();
    }, 1000);
  });
  void sw.register('./sw.js').then((reg) => {
    let checked = Date.now();
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible' || Date.now() - checked < CHECK_EVERY) return;
      checked = Date.now();
      reg.update().catch(() => {});
    });
  }).catch(() => {});
}
