import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const output = new URL('hackernews-powertools.user.js', root);
const metadata = await readFile(new URL('src/metadata.txt', root), 'utf8');
const bundle = await build({
  absWorkingDir: fileURLToPath(root),
  entryPoints: ['src/main.ts'],
  bundle: true,
  format: 'iife',
  target: 'es2022',
  charset: 'utf8',
  loader: { '.css': 'text' },
  banner: { js: metadata.trimEnd() + '\n\n// Generated from src/ with npm run build.' },
  footer: { js: '/* markdown-it license\n' + await readFile(new URL('node_modules/markdown-it/LICENSE', root), 'utf8') + '*/' },
  write: false,
});
const script = bundle.outputFiles[0].text;
const version = metadata.match(/^\/\/ @version\s+(\d+(?:\.\d+)+)\s*$/m)?.[1];
if (!version) throw new Error('Missing numeric userscript version in src/metadata.txt.');
const releasePath = `releases/${version}/hackernews-powertools.user.js`;
const release = new URL('docs/' + releasePath, root);
const page = new URL('docs/index.html', root);
const html = await readFile(page, 'utf8');
const installButton = /(<a class="primary" data-install href=")[^"]+(">Install v)[\d.]+( in Tampermonkey)/;
if (!installButton.test(html)) throw new Error('Missing install button in docs/index.html.');
const updatedPage = html.replace(installButton, (_, before, label, after) => before + releasePath + label + version + after);

if (process.argv.includes('--check')) {
  for (const artifact of [output, release]) {
    if (await readFile(artifact, 'utf8') !== script) throw new Error(artifact.pathname + ' is out of date. Run npm run build.');
  }
  if (updatedPage !== html) throw new Error('The landing page install link is out of date. Run npm run build.');
} else {
  await mkdir(new URL('.', release), { recursive: true });
  await Promise.all([writeFile(output, script), writeFile(release, script)]);
  if (updatedPage !== html) await writeFile(page, updatedPage);
}
