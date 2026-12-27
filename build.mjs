import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
const file = (name) => readFile(name, 'utf8');
const [html, style, license, thirdParty, bundle] = await Promise.all([
  file('src/index.html'),
  file('src/style.css'),
  file('LICENSE'),
  file('THIRD_PARTY_LICENSES.txt'),
  build({
    entryPoints: ['src/viewer.js'],
    write: false,
    bundle: true,
    format: 'iife',
    target: 'es2022',
    minify: true,
    legalComments: 'inline',
    charset: 'utf8',
  }),
]);
const code = bundle.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const page = html
  .replace('/* THEME */', () => style)
  .replace('/* PLAYER */', () => code)
  .replace('<!-- CREDITS -->', () => ['<!--', license, thirdParty, '-->'].join('\n'));
await mkdir('docs', { recursive: true });
await writeFile('docs/index.html', page);
console.log('docs/index.html ·', (Buffer.byteLength(page) / 1024).toFixed(1), 'KiB · opens offline');
