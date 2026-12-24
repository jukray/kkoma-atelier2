// 빌드: dist/ (PWA, HTTPS 호스팅용) + dist-web/ (미리보기용, 서비스 워커 없음)
import { build } from 'esbuild';
import { compile } from 'tailwindcss';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(p, 'utf8');
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));

// Tailwind: 소스에 등장한 클래스 이름만 생성합니다.
const candidates = [...new Set(walk('src').filter((f) => f.endsWith('.tsx')).flatMap((f) => read(f).match(/[^\s"'`{}<>=;()]+/g) ?? []))];
const compiler = await compile(read('src/styles.css'), {
  base: process.cwd(),
  loadStylesheet: async (id) => {
    const path = require.resolve(id === 'tailwindcss' ? 'tailwindcss/index.css' : id);
    return { path, base: dirname(path), content: read(path) };
  },
});
// 크기를 모두 rem으로 바꿔 화면이 넓은 기기에서 한꺼번에 키웁니다. 화면 조건과 기준 글자 크기는 px 그대로 둡니다.
const rawCss = compiler.build(candidates).split('\n')
  .map((line) => (/@media|@container|html \{|font-size: clamp\((18|20)px/.test(line) ? line : line.replace(/(?<![\w#.])(\d*\.?\d+)px\b/g, (_, n) => `${+(n / 16).toFixed(4)}rem`)))
  .join('\n');

const js = await build({
  entryPoints: ['src/main.tsx'], bundle: true, minify: true, format: 'iife', target: ['safari15'],
  jsx: 'automatic', charset: 'utf8', write: false, define: { 'process.env.APP_VERSION': JSON.stringify(JSON.parse(read('package.json')).version), 'process.env.NODE_ENV': '"production"' },
  nodePaths: (process.env.NODE_PATH ?? '').split(':').filter(Boolean),
});
const css = await build({ stdin: { contents: rawCss, loader: 'css' }, minify: true, target: ['safari15'], write: false, charset: 'utf8' });

const appJs = js.outputFiles[0].text;
const appCss = css.outputFiles[0].text;
const html = read('public/index.html');

for (const [dir, pwa] of [['dist', true], ['dist-web', false]]) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'app.js'), appJs);
  writeFileSync(join(dir, 'app.css'), appCss);
  cpSync('public/fonts', join(dir, 'fonts'), { recursive: true });
  cpSync('public/voice', join(dir, 'voice'), { recursive: true });
  writeFileSync(
    join(dir, 'index.html'),
    pwa
      ? html.replace('<html lang="ko">', '<html lang="ko" data-pwa="1">')
      : html.replace(/\s*<!-- pwa -->[\s\S]*?<!-- \/pwa -->/, ''),
  );
  if (pwa) {
    cpSync('public/icons', join(dir, 'icons'), { recursive: true });
    cpSync('public/manifest.webmanifest', join(dir, 'manifest.webmanifest'));
    const version = createHash('sha1').update(appJs + appCss + html + read('public/sw.js') + read('public/voice/index.json')).digest('hex').slice(0, 10);
    writeFileSync(join(dir, 'sw.js'), read('public/sw.js').replace('__VERSION__', version));
  }
}
console.log(`app.js ${(appJs.length / 1024) | 0} KB, app.css ${(appCss.length / 1024) | 0} KB`);
