// 아이폰 크기 + 터치 이벤트로 전체 흐름을 확인합니다. (실행: npm run test:e2e, playwright 필요)
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { TEMPLATES } from '../src/content/templates';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = process.env.SHOTS ?? 'tests/shots';
mkdirSync(SHOTS, { recursive: true });

async function main() {
  const server = spawn('python3', ['-m', 'http.server', '4173', '-d', 'dist'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 760 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  const page = await context.newPage();
  // 녹음된 목소리로 읽지 못한 글
  const unvoiced = new Set<string>();
  await page.exposeFunction('__miss', (t: string) => unvoiced.add(t));
  await page.addInitScript(() => window.addEventListener('kk-voice-miss', (e) => (window as any).__miss((e as CustomEvent).detail)));
  const errors: string[] = [];
  page.on('pageerror', (e: Error) => errors.push(e.message));
  page.on('console', (m: any) => m.type() === 'error' && !/fonts\.g|ERR_/.test(m.text() + m.location().url) && errors.push(m.text()));
  await context.route(/fonts\.(googleapis|gstatic)\.com/, (r: any) => r.abort());
  const cdp = await context.newCDPSession(page);

  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (name: string) => page.screenshot({ path: join(SHOTS, `${name}.png`) });
  const click = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).first().tap();
    await wait(250);
  };
  const touch = (type: string, points: [number, number][]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
  /** 그림 좌표(0~1000)를 화면 좌표로 */
  const toScreen = async () => {
    const b = (await page.locator('.content').boundingBox())!;
    return ([x, y]: [number, number]): [number, number] => [b.x + (x / 1000) * b.width, b.y + (y / 1000) * b.height];
  };
  const swipe = async (pts: [number, number][]) => {
    await touch('touchStart', [pts[0]!]);
    for (const p of pts.slice(1)) await touch('touchMove', [p]);
    await touch('touchEnd', []);
    await wait(60);
  };
  /** 색칠 레이어의 색 (그림 좌표) */
  const paintAt = (x: number, y: number): Promise<number[]> =>
    page.evaluate(([px, py]: number[]) => {
      const c = document.querySelector('.content canvas') as HTMLCanvasElement;
      return Array.from(c.getContext('2d')!.getImageData((px! / 1000) * c.width, (py! / 1000) * c.height, 1, 1).data);
    }, [x, y]);

  await page.goto('http://localhost:4173/');
  await page.getByRole('button', { name: '그림 그리기' }).waitFor();
  await shot('01-home-empty');

  // 따라 그리기
  await click('그림 그리기');
  await shot('02-draw-menu');
  await page.getByRole('button', { name: '따라 그리기' }).tap();
  await wait(300);
  await shot('03-templates');
  await page.getByRole('button', { name: /고양이/ }).tap();
  await wait(1500);
  await shot('04-trace-start');
  assert.ok(await page.getByTestId('trace-guide').isVisible());

  const cat = TEMPLATES.find((t) => t.id === 'cat')!;
  const map = await toScreen();
  for (const stroke of cat.steps[0]!.strokes) await swipe(stroke.map(map));
  await wait(200);
  const progress = () => page.getByRole('progressbar', { name: '그림 진행도' }).getAttribute('aria-valuenow').then(Number);
  const p1 = await progress();
  assert.ok(p1 >= 18 && p1 <= 40, `첫 단계 후 진행도 ${p1}`);
  await click('다음 단계');
  for (const s of cat.steps.slice(1)) for (const stroke of s.strokes) await swipe(stroke.map((p, i): [number, number] => map([p[0] + Math.sin(i / 3) * 5, p[1] + Math.cos(i / 4) * 5])));
  await wait(200);
  assert.ok((await progress()) >= 90, '모두 따라 그리면 진행도 90% 이상');
  await click('2단계');
  await wait(700);
  await shot('05-trace-done');
  await click('되돌리기');
  await click('다시 하기');

  // 색칠
  await page.getByRole('button', { name: /색칠하러 가기/ }).tap();
  await page.getByRole('button', { name: '페인트통' }).waitFor();
  await wait(600);
  const map2 = await toScreen();
  const tapAt = async (p: [number, number]) => swipe([map2(p)]);
  await click('색 #ffd23f');
  await tapAt([500, 270]);
  assert.ok((await paintAt(500, 270))[3]! > 200, '페인트통으로 얼굴이 칠해짐');
  assert.ok((await paintAt(360, 410))[3]! > 200, '수염 사이도 얼굴과 함께 칠해짐');
  assert.equal((await paintAt(60, 60))[3], 0, '배경으로 새지 않음');
  await click('크레파스');
  await click('색 #59c3f5');
  // 몸 안에서 시작해 바깥까지 긋기
  await swipe([[500, 700], [560, 700], [640, 700], [720, 700], [820, 760], [900, 780]].map((p) => map2(p as [number, number])));
  let inside = 0;
  for (let x = 480; x < 600; x += 7) inside += (await paintAt(x, 700))[3]! > 0 ? 1 : 0;
  assert.ok(inside > 8, '몸 안은 칠해짐');
  for (let x = 800; x < 900; x += 10) assert.equal((await paintAt(x, 760 + (x - 820) * 0.25))[3], 0, `선 밖 보호 x=${x}`);
  await click('되돌리기');
  assert.equal((await paintAt(540, 700))[3], 0, '되돌리기');
  await click('다시 하기');
  assert.ok((await paintAt(540, 700))[3]! > 0 || (await paintAt(547, 701))[3]! > 0, '다시 하기');
  for (const [tool, color, y] of [['물감붓', '색 #9b6ee8', 760], ['연필', '색 #3d3356', 640], ['사인펜', '색 #2fae72', 590]] as const) {
    await click(tool);
    await click(color);
    await swipe([[420, y], [460, y + 14], [500, y], [540, y + 14], [580, y]].map((p) => map2(p as [number, number])));
  }
  await click('지우개');
  await swipe([[420, 590], [500, 590]].map((p) => map2(p as [number, number])));

  // 두 손가락 확대
  const [cx, cy] = map2([500, 500]);
  await touch('touchStart', [[cx - 30, cy]]);
  await touch('touchStart', [[cx - 30, cy], [cx + 30, cy]]);
  await touch('touchMove', [[cx - 90, cy], [cx + 90, cy]]);
  await touch('touchEnd', []);
  await wait(200);
  assert.ok((await page.locator('.content').boundingBox())!.width > 600, '두 손가락 확대');
  await click('전체 보기');
  await wait(200);
  assert.ok((await page.locator('.content').boundingBox())!.width < 400, '전체 보기 버튼이 터치로 동작');

  await click('마법 색');
  await shot('06-magic-sheet');
  await page.getByRole('button', { name: '자동 색칠' }).first().tap();
  await wait(500);
  assert.ok((await paintAt(360, 205))[3]! > 200, '자동 배색이 귀를 칠함');
  await shot('07-colored');

  // 완성 → 이름 → 탄생
  await page.getByRole('button', { name: /다 했어요/ }).tap();
  await page.getByLabel('그림 이름').waitFor();
  await wait(900);
  await shot('08-complete');
  await page.getByLabel('그림 이름').fill('용용이');
  await page.getByRole('button', { name: /살아나라! 친구 만들기/ }).tap();
  await page.locator('.eyebox img').waitFor();
  await wait(600);
  await shot('09-birth-eyes');
  await page.getByRole('button', { name: /살아나라, 짠/ }).tap();
  await wait(1500);
  await shot('10-birth-magic');
  await page.getByLabel('펫 이름').waitFor();
  await wait(500);
  await shot('11-birth-name');
  await page.getByRole('button', { name: /안녕, 반가워/ }).tap();
  await page.getByRole('button', { name: '밥 주기' }).waitFor();
  await wait(800);
  await shot('12-care');

  // 돌보기
  const gauge = (n: string) => page.getByRole('meter', { name: n }).getAttribute('aria-valuenow').then(Number);
  const full = await gauge('배부름');
  await click('밥 주기');
  await shot('13-food');
  await page.getByRole('button', { name: /사과/ }).tap();
  await wait(1300);
  await shot('14-eating');
  await wait(3800);
  assert.ok((await gauge('배부름')) > full, '배부름 증가');

  const clean = await gauge('깨끗함');
  await click('씻기기');
  const area = (await page.locator('.petarea').boundingBox())!;
  const mid: [number, number] = [area.x + area.width / 2, area.y + area.height * 0.62];
  await touch('touchStart', [mid]);
  for (let i = 0; i < 14; i++) await touch('touchMove', [[mid[0] + (i % 2 ? 50 : -50), mid[1] + (i - 7) * 6]]);
  await shot('15-washing');
  for (let i = 0; i < 16; i++) await touch('touchMove', [[mid[0] + (i % 2 ? 50 : -50), mid[1] + (i - 8) * 6]]);
  await touch('touchEnd', []);
  await wait(4500);
  assert.ok((await gauge('깨끗함')) > clean, '깨끗함 증가');

  await click('놀아주기');
  for (let i = 0; i < 3; i++) {
    await page.getByRole('button', { name: '공 던지기' }).tap({ force: true });
    await wait(1400);
  }
  await wait(2200);
  await click('재우기');
  await wait(1800);
  await shot('16-sleep');
  await page.getByRole('button', { name: /깨우기/ }).tap();
  await wait(2300);
  await click('물 마시기');
  await page.getByRole('button', { name: /우유/ }).tap();
  await wait(5000);

  // 홈, 보관함, 부모 메뉴
  await click('뒤로 가기');
  await wait(900);
  await shot('17-home-pet');
  await page.locator('.bigbtn').nth(2).tap();
  await page.getByRole('button', { name: /산호바다/ }).waitFor();
  await click('뒤로 가기');
  await page.locator('.dock button').first().tap();
  await wait(400);
  await shot('18-gallery');
  await click('뒤로 가기');
  await click('부모 메뉴');
  const q = page.locator('.question');
  const answer = String(Number(await q.getAttribute('data-a')) * Number(await q.getAttribute('data-b')));
  for (const d of answer) await page.locator('.keypad button', { hasText: d }).tap();
  await page.getByText('아이 프로필').waitFor();
  await shot('19-parent');

  // 다시 열어도 남아 있고, 오프라인에서도 실행
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await wait(800);
  await context.setOffline(true);
  await page.reload();
  await page.getByRole('button', { name: '그림 그리기' }).waitFor({ timeout: 8000 });
  await wait(800);
  assert.ok(await page.getByRole('button', { name: '용용이 쓰다듬기' }).isVisible(), '오프라인 새로고침 후 펫 유지');
  await click('그림 그리기');
  await page.getByRole('button', { name: '마음대로 그리기' }).tap();
  await wait(600);
  const m3 = await toScreen();
  await swipe(Array.from({ length: 41 }, (_, i): [number, number] => m3([500 + 230 * Math.cos((i / 41) * 6.28), 500 + 250 * Math.sin((i / 41) * 6.28)])));
  await wait(900);
  await click('뒤로 가기');
  await click('뒤로 가기');
  await page.locator('.dock button').first().tap();
  await wait(400);
  assert.equal(await page.locator('.card').count(), 2, '오프라인에서 그린 그림도 저장됨');

  // 가로 화면과 작은 화면
  await context.setOffline(false);
  await click('뒤로 가기');
  await page.setViewportSize({ width: 760, height: 390 });
  await wait(600);
  await shot('20-home-landscape');
  await click('그림 그리기');
  await page.getByRole('button', { name: '따라 그리기' }).tap();
  await wait(300);
  await page.getByRole('button', { name: /고양이/ }).tap();
  await wait(1500);
  await shot('21-trace-landscape');
  await page.setViewportSize({ width: 375, height: 620 });
  await wait(600);
  await shot('22-trace-small');

  assert.deepEqual(errors, []);
  assert.deepEqual([...unvoiced].filter((t) => !/내가 만든|테스트/.test(t)), [], '녹음에 빠진 문장이 없어야 함');
  console.log('E2E 통과');
  await browser.close();
  server.kill();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
