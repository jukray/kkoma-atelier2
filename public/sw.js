// 앱 전체를 미리 저장해 오프라인에서도 그리기와 저장이 되게 합니다.
const CACHE = 'kkoma-__VERSION__';
// 목소리 꾸러미는 이름에 내용의 지문이 있어, 앱이 바뀌어도 다시 받지 않습니다.
const VOICE = 'kkoma-voice';
const SHELL = ['./', './index.html', './app.js', './app.css', './fonts/jua.woff2', './voice/index.json', './manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('kkoma-') && k !== CACHE && k !== VOICE).map((k) => caches.delete(k))))
      .then(pruneVoice)
      .then(() => self.clients.claim()),
  );
});

async function pruneVoice() {
  try {
    const index = await (await caches.match('./voice/index.json')).json();
    const c = await caches.open(VOICE);
    for (const r of await c.keys()) if (!index.files.includes(r.url.split('/').pop())) await c.delete(r);
  } catch {
    /* 다음 업데이트 때 정리 */
  }
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (url.origin !== location.origin) return;
  if (/\/voice\/.+\.bin$/.test(url.pathname)) {
    e.respondWith(
      caches.open(VOICE).then(async (c) => {
        const hit = await c.match(e.request);
        if (hit) return hit;
        const res = await fetch(e.request);
        if (res.ok) e.waitUntil(c.put(e.request, res.clone()).catch(() => {}));
        return res;
      }),
    );
    return;
  }
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(e.request).catch(() => caches.match('./index.html'))),
  );
});
