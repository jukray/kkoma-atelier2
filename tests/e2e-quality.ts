// 앱 품질: 업데이트 자동 적용, 오류 복구, 외부 접속 없음, 음악, 이용 시간, 누르는 크기
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = process.env.SHOTS ?? 'tests/shots';
mkdirSync(SHOTS, { recursive: true });

const site = mkdtempSync(join(tmpdir(), 'kk-'));
cpSync('dist', site, { recursive: true });
const server = spawn('python3', ['-m', 'http.server', '4181', '-d', site], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  // 소리 장치가 만드는 음의 수를 셉니다.
  await context.addInitScript(() => {
    (window as any).__notes = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...a: any) { (window as any).__notes++; return start.apply(this, a); };
  });
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const outside: string[] = [];
  page.on('request', (r: any) => { if (!r.url().startsWith('http://localhost:4181') && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  const btn = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (n: string) => page.screenshot({ path: join(SHOTS, `q-${n}.png`) });

  await page.goto('http://localhost:4181/');
  await btn('구경 친구').tap();
  await btn(/쓰다듬기$/).waitFor();
  assert.ok(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].some((f) => f.family.includes('Jua') && f.status === 'loaded'); }), '내장 글꼴을 써야 함');

  // 펫의 제안
  await page.locator('.whisper').waitFor();
  await wait(500);
  await shot('01-whisper');
  await page.locator('.whisper').tap({ force: true });
  await wait(700);
  assert.equal(await page.locator('.home').count(), 0, '제안을 누르면 그 놀이로 가야 함');
  await page.reload();

  // 음악: 켜면 음이 이어지고 끄면 멈춤
  const notes = async () => { const a = await page.evaluate(() => (window as any).__notes); await wait(2500); return (await page.evaluate(() => (window as any).__notes)) - a; };
  await btn('부모 메뉴').tap();
  await wait(700);
  assert.ok((await notes()) > 0, '배경음악이 나와야 함');
  const q = page.locator('.question');
  const answer = Number(await q.getAttribute('data-a')) * Number(await q.getAttribute('data-b'));
  for (const d of String(answer)) await btn(d).tap();
  await page.locator('#set-music').waitFor();
  await shot('02-parent');
  await page.locator('#set-music').uncheck();
  await wait(300);
  assert.equal(await notes(), 0, '음악을 끄면 멈춰야 함');
  await page.locator('#set-music').check();

  // 이용 시간이 저장됨
  await wait(3000);
  const saved = await page.evaluate(async () => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    await new Promise((r) => setTimeout(r, 300));
    delete (document as any).visibilityState;
    document.dispatchEvent(new Event('visibilitychange'));
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('kkoma-atelier'); o.onsuccess = () => r(o.result); });
    const u: any = await new Promise((r) => { const g = db.transaction('kv').objectStore('kv').get('usage'); g.onsuccess = () => r(g.result); });
    db.close();
    return u.seconds;
  });
  assert.ok(saved >= 5, '이용 시간이 저장돼야 함');

  // 화면 하나가 깨져도 홈으로 돌아올 수 있음
  await btn('뒤로 가기').tap();
  await btn(/쓰다듬기$/).waitFor();
  await page.evaluate(async () => {
    const db: IDBDatabase = await new Promise((r) => { const o = indexedDB.open('kkoma-atelier'); o.onsuccess = () => r(o.result); });
    const tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put([{ id: 'broken', title: '깨진 책', createdAt: 1, hero: null, pages: [] }], 'books');
    await new Promise((r) => (tx.oncomplete = r));
    db.close();
  });
  await btn('동화책 보관함').tap();
  await page.getByText('앗, 길을 잃었어요').waitFor();
  await wait(400);
  await shot('03-lost');
  await btn(/홈으로 가기/).tap();
  await btn(/쓰다듬기$/).waitFor();
  assert.ok(await page.evaluate(() => JSON.parse(localStorage.getItem('kk-problems') ?? '[]').length) > 0, '문제가 기록돼야 함');

  // 새 버전 자동 적용
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await btn(/쓰다듬기$/).waitFor();
  await page.evaluate(() => ((window as any).__old = true));
  writeFileSync(join(site, 'app.js'), readFileSync(join(site, 'app.js'), 'utf8') + '\nwindow.__newer=1;');
  writeFileSync(join(site, 'sw.js'), readFileSync(join(site, 'sw.js'), 'utf8').replace(/kkoma-[0-9a-f]+/, 'kkoma-next'));
  await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r!.update()));
  await page.waitForFunction(() => (window as any).__newer === 1 && !(window as any).__old, undefined, { timeout: 15000 });
  await btn(/쓰다듬기$/).waitFor();

  // 아이 화면에서 누르는 크기 (가장 짧은 변)
  const small: string[] = [];
  const audit = async (where: string) => {
    await wait(700);
    small.push(...(await page.evaluate((w: string) =>
      [...document.querySelectorAll('button')].filter((b) => b.offsetWidth && !b.disabled).map((b) => [b.getAttribute('aria-label') || b.textContent, Math.min(b.offsetWidth, b.offsetHeight)] as const).filter(([, s]) => s < 44).map(([n, s]) => `${w}: ${n} ${s}px`), where)));
  };
  await audit('홈');
  for (const [open, back] of [['펫 키우기', 1], ['모험 떠나기', 1], ['나의 동화책', 1], ['나의 집', 1], ['나의 그림', 1], ['나의 펫', 1]] as const) {
    await btn(open).tap();
    await audit(open);
    if (open === '펫 키우기') {
      await btn('밥 주기').tap();
      await audit('밥 고르기');
      await btn('그만').tap();
      await btn(/옷장/).tap();
      await audit('옷장');
      await btn('뒤로 가기').tap();
      await wait(400);
    }
    if (open === '나의 집') {
      await btn(/꾸미기/).tap();
      await audit('꾸미기');
    }
    for (let i = 0; i < back; i++) await btn('뒤로 가기').tap();
    await wait(400);
  }
  await btn('그림 그리기').tap();
  await audit('그림 메뉴');
  await btn(/마음대로/).tap();
  await audit('그리기');
  await shot('04-draw');
  await btn('보통 선').tap();
  await btn('굵은 선').waitFor();
  await btn('뒤로 가기').tap();
  await page.locator(".choice").nth(2).tap();
  await wait(400);
  await audit('도안');
  await page.locator('.card').first().tap();
  await audit('색칠');
  await shot('05-color');
  if (small.length) console.log(small.join('\n'));
  assert.deepEqual(small, [], '44px보다 작은 버튼이 없어야 함');
  assert.deepEqual(outside, [], '외부 서버에 접속하지 않아야 함');
  // 아이패드: 세로와 가로 모두 크게 보이고 넘치지 않음
  const phone = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  assert.equal(phone, 16, '아이폰 크기는 그대로여야 함');
  for (const [w, h] of [[744, 1059], [820, 1106], [1024, 1292], [1180, 746], [1366, 950]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.reload();
    await btn(/쓰다듬기$/).waitFor();
    const r = await page.evaluate(() => ({
      k: parseFloat(getComputedStyle(document.documentElement).fontSize) / 16,
      out: [...document.querySelectorAll('button')].filter((b) => { const q = b.getBoundingClientRect(); return q.right > innerWidth + 1 || q.bottom > innerHeight + 1 || q.left < -1; }).map((b) => `${b.getAttribute('aria-label') ?? b.textContent} ${JSON.stringify(b.getBoundingClientRect())}`),
    }));
    assert.ok(r.k >= 1.25, `${w}x${h}에서 커져야 함 (${r.k})`);
    assert.deepEqual(r.out, [], `${w}x${h}에서 버튼이 넘치지 않아야 함`);
  }
  console.log('E2E(quality) 통과');
} finally {
  await browser.close();
  server.kill();
}
