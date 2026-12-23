// 기기 두 대 동기화 + 목소리 녹음. Supabase는 같은 규칙의 가짜 서버로 대신합니다.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT ?? 'playwright');
const SHOTS = 'tests/shots';
mkdirSync(SHOTS, { recursive: true });

const rows = new Map<string, any>();
let seq = 0;
const api = createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', '*');
  if (req.method === 'OPTIONS') return res.end();
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    const b = JSON.parse(body);
    let out: unknown;
    if (req.url!.endsWith('kk_push')) {
      for (const it of b.p_items) {
        const key = `${b.p_name}/${it.kind}/${it.id}`;
        if (!rows.has(key) || it.updated_at >= rows.get(key).updated_at) rows.set(key, { ...it, family: b.p_name, seq: ++seq });
      }
      out = b.p_items.length;
    } else out = [...rows.values()].filter((r) => r.family === b.p_name && r.seq > b.p_since).sort((x, y) => x.seq - y.seq).slice(0, 15);
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify(out));
  });
});

async function main() {
  api.listen(4190);
  const web = spawn('python3', ['-m', 'http.server', '4178', '-d', 'dist'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const browser = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const errors: string[] = [];
  const device = async () => {
    const context = await browser.newContext({ viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true, serviceWorkers: 'block', permissions: ['microphone'] });
    await context.route(/fonts\.(googleapis|gstatic)\.com/, (r: any) => r.abort());
    await context.addInitScript(() => ((window as any).__sync = { url: 'http://localhost:4190', key: 'test' }));
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    page.on('pageerror', (e: Error) => errors.push(e.message));
    await page.goto('http://localhost:4178/');
    return { context, page };
  };
  const tap = async (page: any, name: string | RegExp) => {
    await page.getByRole('button', { name, exact: typeof name === 'string' }).first().tap({ force: true });
    await page.waitForTimeout(350);
  };
  const enter = async (page: any, name: string) => {
    await page.getByLabel('아이 이름').fill(name);
    await tap(page, '들어가기');
    await page.getByRole('button', { name: '그림 그리기' }).waitFor();
  };
  const saved = (page: any) => page.getByText('☁️ 저장됐어요').waitFor();

  // 1번 기기: 이름 → 친구 만들기 → 동화책 → 녹음
  const a = await device();
  await a.page.screenshot({ path: join(SHOTS, 's-01-name.png') });
  await enter(a.page, '하 늘');
  await tap(a.page, '구경 친구 만나기');
  await a.page.getByRole('button', { name: /쓰다듬기$/ }).waitFor();
  await tap(a.page, '나의 동화책');
  for (const n of [/산호바다/, /새 친구/, /뽀글/, /춤추기/, '📖 책 만들기']) await tap(a.page, n);
  await tap(a.page, '다음 쪽');
  await tap(a.page, '목소리 녹음');
  await tap(a.page, '⏺ 이 쪽 녹음');
  await a.page.waitForTimeout(900);
  await tap(a.page, '⏹ 녹음 끝내기');
  await a.page.getByRole('button', { name: '▶ 듣기' }).waitFor();
  await a.page.screenshot({ path: join(SHOTS, 's-02-record.png') });
  await tap(a.page, '뒤로 가기');
  await tap(a.page, '뒤로 가기');
  await a.page.waitForTimeout(3500);
  await saved(a.page);
  await a.page.screenshot({ path: join(SHOTS, 's-03-home-saved.png') });
  assert.ok([...rows.keys()].some((k) => k.startsWith('하늘/images/rec:')), '녹음이 올라가야 함');

  // 2번 기기: 같은 이름이면 그대로 이어짐
  const b = await device();
  await enter(b.page, '하늘');
  await b.page.getByRole('button', { name: /쓰다듬기$/ }).waitFor();
  await tap(b.page, '동화책 보관함');
  await b.page.locator('.bookcover').first().tap();
  await tap(b.page, '다음 쪽');
  await tap(b.page, '목소리 녹음');
  await b.page.getByRole('button', { name: '▶ 듣기' }).waitFor();
  await tap(b.page, '뒤로 가기');
  await tap(b.page, '뒤로 가기');
  await tap(b.page, '나의 그림');
  assert.equal(await b.page.locator('.card').count(), 1);
  await tap(b.page, '뒤로 가기');

  // 2번에서 벽지를 바꾸면 1번에도 반영
  await tap(b.page, '나의 집');
  await tap(b.page, '🛠️ 꾸미기');
  await tap(b.page, /^🎨 벽지/);
  await b.page.waitForTimeout(3000);
  await a.page.reload();
  await a.page.getByRole('button', { name: '나의 집' }).waitFor();
  await tap(a.page, '나의 집');
  await tap(a.page, '🛠️ 꾸미기');
  await a.page.getByRole('button', { name: /벽지 숲속방/ }).waitFor();

  // 오프라인에서 만든 것은 다시 연결되면 올라감
  await tap(a.page, '✅ 다 했어');
  await tap(a.page, '뒤로 가기');
  const before = [...rows.values()].filter((r) => r.kind === 'book').length;
  await a.context.setOffline(true);
  await tap(a.page, '나의 동화책');
  for (const n of [/별빛 우주/, /잠자기 전/, /삐삐/, /숨바꼭질/, '📖 책 만들기']) await tap(a.page, n);
  await a.page.waitForTimeout(2500);
  await a.context.setOffline(false);
  await a.page.waitForTimeout(4000);
  assert.equal([...rows.values()].filter((r) => r.kind === 'book').length, before + 1);

  // 다른 이름은 빈 작업실
  const c = await device();
  await enter(c.page, '바다');
  await c.page.getByRole('button', { name: '구경 친구 만나기' }).waitFor();

  assert.deepEqual(errors, []);
  console.log('E2E(sync) 통과', rows.size, 'rows');
  await browser.close();
  web.kill();
  api.close();
}
main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
