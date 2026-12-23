import { createRoot } from 'react-dom/client';
import { App } from './App';
import type { Route } from './app/context';
import { createRepository } from './data/idb';
import { unlockAudio } from './services/audio';

async function start(initialRoute?: Route) {
  const { repo, sync } = await createRepository();
  // 화면을 그리기 전에 잠깐 내려받아 봅니다. 느리면 먼저 열고 뒤에서 이어 받습니다.
  if (sync) await Promise.race([sync.sync(), new Promise((r) => setTimeout(r, 2500))]);
  const settings = await repo.getSettings();
  let route = initialRoute;
  window.claude?.hot?.snapshot(() => ({ route }));
  createRoot(document.getElementById('root')!, { onUncaughtError: (e) => window.__fail?.(e) }).render(
    <App repo={repo} sync={sync} initialSettings={settings} initialRoute={initialRoute} onRoute={(r) => (route = r)} />,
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
  window.addEventListener('load', () => void navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
