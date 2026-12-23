import { createRoot } from 'react-dom/client';
import { App } from './App';
import type { Route } from './app/context';
import { createRepository } from './data/idb';
import { recordProblem, watchProblems } from './core/errors';
import { watchUpdates } from './core/updates';
import { followVisibility, unlockAudio } from './services/audio';
import { UsageClock } from './services/usage';

let current: Route = { name: 'home' };
watchProblems();
followVisibility();

async function start(initialRoute?: Route) {
  const repo = await createRepository();
  const settings = await repo.getSettings();
  const usage = await UsageClock.open(repo);
  current = initialRoute ?? current;
  window.claude?.hot?.snapshot(() => ({ route: current }));
  createRoot(document.getElementById('root')!, { onUncaughtError: (e) => { recordProblem(e); window.__fail?.(e); } }).render(
    <App repo={repo} usage={usage} initialSettings={settings} initialRoute={initialRoute} onRoute={(r) => (current = r)} />,
  );
}

// 아이폰 Safari의 확대 제스처와 꾹 누르기 메뉴를 막습니다.
for (const type of ['gesturestart', 'contextmenu', 'dblclick']) document.addEventListener(type, (e) => e.preventDefault(), { passive: false });

const hot = window.claude?.hot;
if (hot?.ready) hot.ready((data: { route?: Route }) => void start(data?.route).catch((e) => window.__fail?.(e)));
else void start((hot?.data as { route?: Route } | undefined)?.route).catch((e) => window.__fail?.(e));

// 아이폰은 첫 터치 때 소리와 음성을 한 번 열어 두어야 이후 안내가 들립니다.
document.addEventListener(
  'click',
  () => {
    unlockAudio();
    window.speechSynthesis?.speak(new SpeechSynthesisUtterance(''));
  },
  { once: true, capture: true },
);

// PWA: HTTPS로 호스팅한 빌드에서만 서비스 워커를 켭니다.
if (document.documentElement.dataset.pwa && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => watchUpdates(() => current.name === 'home'));
}
