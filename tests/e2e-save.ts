// 같은 기기에서는 다시 열어도 남는지: 보통 / 연결이 끊긴 뒤 / IndexedDB가 안 될 때 / 다시 될 때
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');

async function main() {
  const web = spawn('python3', ['-m', 'http.server', '4180', '-d', 'dist'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, (r: any) => r.abort());
  const errors: string[] = [];
  const open = async () => {
    const page = await context.newPage();
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e: Error) => errors.push(e.message));
    await page.goto('http://localhost:4180/');
    await page.getByRole('button', { name: '그림 그리기' }).waitFor();
    return page;
  };
  const friend = (p: any) => p.getByRole('button', { name: /쓰다듬기$/ });
  const make = async (p: any) => {
    await p.getByRole('button', { name: '구경 친구' }).tap();
    await friend(p).waitFor();
    await p.waitForTimeout(500);
  };

  // 1) 탭을 닫고 새로 열어도 남음
  let page = await open();
  await make(page);
  await page.close();
  page = await open();
  await friend(page).waitFor();

  // 2) 연결이 끊겨도(첫 시도 실패) 다시 열어 저장
  await page.evaluate(() => {
    const real = IDBDatabase.prototype.transaction;
    let broken = true;
    IDBDatabase.prototype.transaction = function (this: IDBDatabase, ...a: any[]) {
      if (broken) {
        broken = false;
        throw new DOMException('lost', 'InvalidStateError');
      }
      return (real as any).apply(this, a);
    } as any;
  });
  await page.getByRole('button', { name: '나의 집' }).tap();
  await page.getByRole('button', { name: '🛠️ 꾸미기' }).tap();
  await page.getByRole('button', { name: /^🎨 벽지/ }).tap();
  await page.waitForTimeout(700);
  await page.close();
  page = await open();
  await page.getByRole('button', { name: '나의 집' }).tap();
  await page.getByRole('button', { name: '🛠️ 꾸미기' }).tap();
  await page.getByRole('button', { name: /벽지 숲속방/ }).waitFor();
  await page.close();

  // 3) IndexedDB가 안 열리면 예비 저장소에 남고, 4) 다시 열리면 옮겨 옴
  await context.clearCookies();
  const c2 = await browser.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  await c2.route(/fonts\.(googleapis|gstatic)\.com/, (r: any) => r.abort());
  const p2 = await c2.newPage();
  p2.setDefaultTimeout(30000);
  await p2.addInitScript(() => {
    if (!sessionStorage.getItem('ok')) indexedDB.open = () => { throw new Error('blocked'); };
  });
  await p2.goto('http://localhost:4180/');
  await make(p2);
  await p2.reload();
  await friend(p2).waitFor();
  await p2.evaluate(() => sessionStorage.setItem('ok', '1'));
  await p2.reload();
  await friend(p2).waitFor();
  assert.equal(await p2.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('kk:')).length), 0, '옮긴 뒤 예비 저장소는 비어야 함');

  assert.deepEqual(errors, []);
  console.log('E2E(save) 통과');
  await browser.close();
  web.kill();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
