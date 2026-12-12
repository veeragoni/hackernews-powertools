import { build } from 'esbuild';
import { readFile, writeFile } from 'node:fs/promises';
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
  write: false,
});
const script = bundle.outputFiles[0].text;
if (process.argv.includes('--check')) {
  if (await readFile(output, 'utf8') !== script) {
    console.error('The userscript is out of date. Run npm run build.');
    process.exitCode = 1;
  }
} else {
  await writeFile(output, script);
}
