#!/usr/bin/env node
/**
 * Bundle the small slice of Team Soapbox's Nostrify that Plebs uses at runtime.
 *
 * The app is a plain static site, so the bundle is committed as
 * `vendor/nostrify.js` and loaded with a classic <script>. Regenerate it with
 * `npm run build:vendor` after changing the pinned version in package.json.
 */
import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'vendor/nostrify.js');

const { version } = JSON.parse(
  await readFile(path.join(ROOT, 'node_modules/@nostrify/nostrify/package.json'), 'utf8'),
);

const result = await build({
  stdin: {
    contents: `
      export { NPool, NRelay1, NSet, NKinds } from '@nostrify/nostrify';
    `,
    resolveDir: ROOT,
    sourcefile: 'plebs-nostrify-entry.js',
    loader: 'js',
  },
  bundle: true,
  minify: true,
  format: 'iife',
  globalName: 'Nostrify',
  platform: 'browser',
  target: ['es2022'],
  legalComments: 'none',
  outfile: OUT,
  write: false,
});

const banner = `/*! Nostrify ${version} — bundled for Plebs. MIT licensed. https://nostrify.dev */\n`;
await mkdir(path.dirname(OUT), { recursive: true });
await writeFile(OUT, banner + result.outputFiles[0].text, 'utf8');

console.log(`vendor/nostrify.js ${(result.outputFiles[0].contents.byteLength / 1024).toFixed(0)} kB (Nostrify ${version})`);
