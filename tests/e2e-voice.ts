// 목소리: 녹음으로 말하는지, 말하는 동안 끊기고 이어지는지, 오프라인에서도 나는지
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const server = spawn('python3', ['-m', 'http.server', '4183', '-d', 'dist'], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  await context.addInitScript(() => {
    const w = window as any;
    w.__clips = [];
    w.__robot = [];
    const start = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (at = 0, ...a: any) {
      if (this.buffer!.duration > 0.3) w.__clips.push([+at.toFixed(2), +this.buffer!.duration.toFixed(2)]);
      return start.call(this, at, ...a);
    };
    Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, getVoices: () => [], speak: (u: any) => w.__robot.push(u.text), speaking: false } });
    w.SpeechSynthesisUtterance = class { constructor(public text: string) {} };
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const btn = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  const wait = (ms: number) => page.waitForTimeout(ms);
  const heard = () => page.evaluate(() => { const w = window as any; const r = { clips: w.__clips, robot: w.__robot }; w.__clips = []; w.__robot = []; return r; });

  await page.goto('http://localhost:4183/');
  await btn('구경 친구').tap();
  await btn(/쓰다듬기$/).waitFor();
  await wait(1200);
  let h = await heard();
  assert.ok(h.clips.length >= 2, '이름과 뒷말을 이어 말해야 함');
  assert.deepEqual(h.robot, []);
  assert.ok(h.clips[1][0] >= h.clips[0][0] + h.clips[0][1], '조각이 겹치지 않아야 함');

  // 오프라인에서도 처음 가는 곳까지 말함
  await page.waitForFunction(async () => (await (await caches.open('kkoma-voice')).keys()).length >= 9, undefined, { timeout: 30000 });
  await page.reload();
  await btn(/쓰다듬기$/).waitFor();
  await context.setOffline(true);
  await page.reload();
  await btn('나의 동화책').tap();
  await btn('🎲 깜짝 동화책').tap();
  await page.locator('.reader').waitFor();
  await wait(900);
  await heard();
  for (let i = 0; i < 9; i++) {
    await btn(/다음/).tap();
    await wait(700);
    h = await heard();
    assert.ok(h.clips.length > 0, `${i + 1}쪽을 읽어야 함`);
    assert.deepEqual(h.robot, [], '기기 음성을 쓰지 않아야 함');
  }
  // 직접 지은 제목도 기기 음성 대신 준비된 말로 읽음
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('kkoma-atelier'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('kv', 'readwrite');
    const store = tx.objectStore('kv');
    const g = store.get('books');
    g.onsuccess = () => store.put(g.result.map((b: any) => ({ ...b, title: '쿵쾅 대모험' })), 'books');
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
  });
  await page.reload();
  await btn('동화책 보관함').tap();
  await page.locator('button', { hasText: '쿵쾅 대모험' }).first().tap();
  await page.locator('.reader').waitFor();
  await wait(1200);
  h = await heard();
  assert.ok(h.clips.length > 0);
  assert.deepEqual(h.robot, []);
  console.log('E2E(voice) 통과');
} finally {
  await browser.close();
  server.kill();
}
