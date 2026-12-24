// 성장·옷장·집·모험·동화책 흐름 (아이폰 크기, 터치). PLAYWRIGHT=... tsx tests/e2e-world.ts
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = process.env.SHOTS ?? 'tests/shots';
mkdirSync(SHOTS, { recursive: true });

async function main() {
  const server = spawn('python3', ['-m', 'http.server', '4177', '-d', 'dist'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 700 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ko-KR' });
  await context.route(/fonts\.(googleapis|gstatic)\.com/, (r: any) => r.abort());
  const page = await context.newPage();
  // 녹음된 목소리로 읽지 못한 글
  const unvoiced = new Set<string>();
  await page.exposeFunction('__miss', (t: string) => unvoiced.add(t));
  await page.addInitScript(() => window.addEventListener('kk-voice-miss', (e) => (window as any).__miss((e as CustomEvent).detail)));
  page.setDefaultTimeout(12000);
  const errors: string[] = [];
  page.on('pageerror', (e: Error) => errors.push(e.message));
  const wait = (ms: number) => page.waitForTimeout(ms);
  const shot = (n: string) => page.screenshot({ path: join(SHOTS, `w-${n}.png`) });
  const btn = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' }).first();
  const tap = async (name: string | RegExp, force = true) => {
    await btn(name).tap({ force });
    await wait(300);
  };

  (globalThis as any).__shot = () => shot('fail');
  await page.goto('http://localhost:4177/');
  await tap('구경 친구');
  await btn(/쓰다듬기$/).waitFor();

  // 옷장
  await tap('펫 키우기');
  await tap('밥 주기');
  await shot('00-food');
  await tap(/식사/);
  await tap(/주먹밥/);
  await wait(3600);
  await tap('물 마시기');
  await tap(/우유/);
  await wait(3200);
  await tap('👒 옷장');
  await tap('고깔모자');
  await tap('안경');
  await tap('동글 안경');
  await tap('목걸이');
  await tap('리본');
  await wait(1600);
  await shot('01-wardrobe');
  await tap('뒤로 가기');
  await shot('02-care');
  await tap('뒤로 가기');
  await shot('03-home');

  // 집: 가구 사용, 추가, 이동
  await tap('나의 집');
  await tap('포근 침대');
  await wait(2200);
  await shot('04-house-sleep');
  await tap('🛠️ 꾸미기');
  await tap('화분');
  const plant = page.locator('.furni[aria-label="화분"]');
  const before = (await plant.boundingBox())!;
  const cdp = await context.newCDPSession(page);
  const touch = (type: string, x?: number, y?: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y, id: 0 }] });
  const [cx, cy] = [before.x + before.width / 2, before.y + before.height / 2];
  await touch('touchStart', cx, cy);
  for (let i = 1; i <= 8; i++) await touch('touchMove', cx - i * 12, cy + i * 6);
  await touch('touchEnd');
  await wait(300);
  const after = (await plant.boundingBox())!;
  assert.ok(Math.abs(after.x - before.x) > 40, '가구가 옮겨져야 함');
  await tap(/^🎨 벽지/);
  await shot('05-house-edit');
  await tap('✅ 다 했어');
  await tap('뒤로 가기');

  // 모험
  await tap('모험 떠나기');
  await shot('06-adventure');
  for (const [world, first] of [['산호바다', '산호'], ['별빛 우주', '우주선 타기'], ['신나는 놀이터', '미끄럼틀'], ['공룡 숲', '커다란 잎'], ['눈꽃 마을', '썰매'], ['과자 나라', '막대사탕'], ['구름 하늘', '구름 점프']] as const) {
    await tap(new RegExp(world));
    await wait(1500);
    await tap(first);
    await shot(`07-${world}`);
    await tap(/^친구 /);
    await page.locator('.quest').waitFor();
    await shot(`18-${world}-quest`);
    await page.locator('.quest button[data-want="true"]').tap({ force: true });
    await wait(400);
    for (let i = 0; i < 3; i++) await tap(/^숨은 /);
    await btn('좋아!').waitFor();
    await shot(`08-${world}-reward`);
    await tap('좋아!');
    // 놀이가 있는 장소를 모두 해 봅니다.
    for (let s = 0; s < 3; s++) {
      if (await page.getByRole('button', { name: '🎲 놀이하기' }).count()) {
        await tap('🎲 놀이하기');
        await shot(`09-${world}-game${s}`);
        if (await page.locator('.paircard').count()) {
          const faces: string[] = [];
          const cards = page.locator('.paircard');
          const n = await cards.count();
          for (let i = 0; i < n; i += 2) {
            for (const j of [i, i + 1]) {
              await cards.nth(j).tap();
              await wait(120);
              faces[j] = (await cards.nth(j).getAttribute('data-face'))!;
            }
            await wait(1200);
          }
          for (const f of new Set(faces)) {
            if ((await page.locator('.paircard:not(.up)').count()) === 0) break;
            const [a, b] = faces.map((v, i) => (v === f ? i : -1)).filter((i) => i >= 0);
            if ((await cards.nth(a!).getAttribute('class'))!.includes('up')) continue;
            await cards.nth(a!).tap();
            await wait(120);
            await cards.nth(b!).tap();
            await wait(700);
          }
        } else if (await page.locator('.floater').count()) {
          while (await page.locator('.floater').count()) {
            await page.locator('.floater').first().dispatchEvent('click');
            await wait(100);
          }
        } else if (await page.locator('.numbtn').count()) {
          for (let i = 0; i < 3; i++) {
            if (i === 0) {
              const thing = page.locator('.countbox button').first();
              if (await thing.count()) {
                await thing.tap({ force: true });
                assert.equal(await page.locator('.counted').count(), 1, '누른 그림에 숫자가 붙어야 함');
              }
            }
            await page.locator('.numbtn[data-ok="true"]').tap({ force: true });
            await wait(1200);
          }
        } else if (await page.locator('.pads').count()) {
          while (await page.locator('.pads').count()) {
            if (!(await page.locator('.pads[data-ready="true"]').count())) {
              await wait(100);
              continue;
            }
            const seq = (await page.locator('.pads').getAttribute('data-seq'))!;
            for (const d of seq) {
              await page.locator('.pad').nth(+d).tap({ force: true });
              await wait(260);
            }
          }
        } else {
          const r = (await page.locator('.digarea').boundingBox())!;
          await touch('touchStart', r.x + 10, r.y + 10);
          for (let row = 0; row < 6; row++)
            for (let col = 0; col < 6; col++) await touch('touchMove', r.x + ((row % 2 ? 5 - col : col) + 0.5) * (r.width / 6), r.y + (row + 0.5) * (r.height / 6));
          await touch('touchEnd');
        }
        await wait(1500);
        assert.equal(await page.locator('.gamebox').count(), 0, `${world} 놀이가 끝나야 함`);
        // 드래그 직후의 첫 탭은 테스트 브라우저가 놓칠 수 있어 한 번 더 누릅니다.
        for (let k = 0; k < 2 && (await page.getByRole('button', { name: '좋아!' }).count()); k++) await tap('좋아!');
      }
      if (s < 2) {
        await tap('다음 장소');
        await wait(1400);
      }
    }
    await tap('뒤로 가기');
  }
  await tap('뒤로 가기');

  // 동화책
  await tap('나의 동화책');
  await shot('10-story-world');
  await tap(/산호바다/);
  await tap(/보물 찾기/);
  await tap(/쿠키/);
  await tap(/뽀글 물고기/);
  await tap(/춤추기/);
  await shot('11-story-title');
  await tap('📖 책 만들기');
  await shot('12-book-cover');
  for (let i = 1; i <= 9; i++) {
    await tap('다음 쪽');
    await wait(400);
    if (i <= 8) await shot(`13-page${i}`);
  }
  await page.reload();
  await btn('동화책 보관함').waitFor();
  await tap('동화책 보관함');
  await shot('14-shelf');
  assert.equal(await page.locator('.bookcover').count(), 1, '새로고침 후에도 책이 남아야 함');
  await tap('뒤로 가기');
  await tap('나의 집');
  assert.equal(await page.locator('.furni[aria-label="화분"]').count(), 1, '새로고침 후에도 가구가 남아야 함');
  await tap('👒 옷 입히기');
  await shot('15-wardrobe-rewards');

  // 가로 화면
  await page.setViewportSize({ width: 740, height: 370 });
  await tap('뒤로 가기');
  await tap('뒤로 가기');
  await tap('모험 떠나기');
  await shot('16-land-adventure');

  assert.deepEqual(errors, []);
  assert.deepEqual([...unvoiced].filter((t) => !/내가 만든|테스트/.test(t)), [], '녹음에 빠진 문장이 없어야 함');
  console.log('E2E(world) 통과');
  await browser.close();
  server.kill();
}
main().catch(async (e) => {
  console.error(e.message);
  await (globalThis as any).__shot?.();
  process.exit(1);
});
