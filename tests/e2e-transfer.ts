// 목소리 녹음 + 작업실 파일을 만들어 새 기기로 옮기기
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = 'tests/shots';
mkdirSync(SHOTS, { recursive: true });

async function main() {
  const web = spawn('python3', ['-m', 'http.server', '4178', '-d', 'dist'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch({ env: { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' }, args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const errors: string[] = [];
  const device = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', permissions: ['microphone'], acceptDownloads: true });
    await context.route(/fonts\.(googleapis|gstatic)\.com/, (r: any) => r.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e: Error) => errors.push(e.message));
    await page.goto('http://localhost:4178/');
    return page;
  };
  const tap = async (page: any, name: string | RegExp) => {
    await page.getByRole('button', { name, exact: typeof name === 'string' }).first().tap({ force: true });
    await page.waitForTimeout(350);
  };
  const parent = async (page: any) => {
    await tap(page, '부모 메뉴');
    const q = page.locator('.question');
    for (const d of String(Number(await q.getAttribute('data-a')) * Number(await q.getAttribute('data-b')))) await page.locator('.keypad button', { hasText: d }).tap();
    await page.getByText('아이 프로필').waitFor();
  };

  const a = await device();
  await tap(a, '구경 친구');
  await a.getByRole('button', { name: /쓰다듬기$/ }).waitFor();
  await tap(a, '나의 동화책');
  for (const n of [/산호바다/, /새 친구/, /쿠키/, /뽀글/, /춤추기/, '📖 책 만들기']) await tap(a, n);
  await tap(a, '다음 쪽');
  await tap(a, '목소리 녹음');
  await tap(a, '⏺ 이 쪽 녹음');
  await a.waitForTimeout(900);
  await tap(a, '⏹ 녹음 끝내기');
  await a.getByRole('button', { name: '▶ 듣기' }).waitFor();
  await tap(a, '뒤로 가기');
  await tap(a, '뒤로 가기');
  await parent(a);
  await a.locator('#child-name').fill('하늘');
  await tap(a, '① 작업실 파일 만들기');
  await a.screenshot({ path: join(SHOTS, 't-01-parent.png') });
  const [download] = await Promise.all([a.waitForEvent('download'), tap(a, '② 파일 저장하기')]);
  assert.match(download.suggestedFilename(), /^꼬마아틀리에_하늘_.*\.json$/);
  const file = join(SHOTS, 'workshop.json');
  await download.saveAs(file);

  const b = await device();
  await b.screenshot({ path: join(SHOTS, 't-02-new-device.png') });
  await b.locator('#home-load').setInputFiles(file);
  await b.getByRole('button', { name: /쓰다듬기$/ }).waitFor();
  await b.getByText('하늘의 작업실').waitFor();
  await tap(b, '동화책 보관함');
  await b.locator('.bookcover').first().tap();
  await tap(b, '다음 쪽');
  await tap(b, '목소리 녹음');
  await b.getByRole('button', { name: '▶ 듣기' }).waitFor();

  assert.deepEqual(errors, []);
  console.log('E2E(transfer) 통과');
  await browser.close();
  web.kill();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
