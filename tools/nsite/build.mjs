#!/usr/bin/env node
/**
 * Assemble the directory `nsyte` uploads for plebs.app's NIP-5A site.
 *
 * Plebs is a static site with no bundler, so the "build" is: copy the files a
 * browser needs into `dist-nsite/`, hash every one, and write a local manifest
 * that mirrors the `path` tags of a kind 35128 event. The manifest lets the
 * preview server (and a human) verify exactly what will be published.
 */
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');

/** Blossom servers usually refuse blobs over 10 MB; fail before publishing. */
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const WARN_FILE_BYTES = 5 * 1024 * 1024;

/**
 * Everything that is not part of the served site. `public/` is excluded on
 * purpose: it only holds symlinks to these same root files (a GitHub Pages
 * convenience), and symlinks cannot be addressed by a NIP-5A path tag.
 */
const DEFAULT_EXCLUDES = new Set([
  '.git',
  '.gitignore',
  '.nsite',
  'node_modules',
  'public',
  'tools',
  'dist-nsite',
  'README.md',
  'CHANGELOG.md',
  'LICENSE',
  'package.json',
  'package-lock.json',
  'eslint.config.mjs',
  '.DS_Store',
]);

const MIME_TYPES = {
  '.avif': 'image/avif',
  '.css': 'text/css; charset=utf-8',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.xml': 'application/xml',
};

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function mimeTypeFor(filePath) {
  const name = filePath.slice(filePath.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  const extension = dot > 0 ? name.slice(dot).toLowerCase() : '';
  return MIME_TYPES[extension] ?? 'application/octet-stream';
}

function formatBytes(bytes) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} kB`;
  return `${bytes} B`;
}

function assertManifestPath(filePath) {
  if (!filePath.startsWith('/')) throw new Error(`manifest path must be absolute: ${filePath}`);
  if (filePath.endsWith('/') || filePath.length < 2) {
    throw new Error(`manifest path must name a file: ${filePath}`);
  }
  if (filePath.includes('//') || filePath.includes('..') || filePath.includes('\\')) {
    throw new Error(`manifest path is not normalised: ${filePath}`);
  }
}

function assertSiteId(id) {
  if (!/^[a-z0-9-]{1,13}$/.test(id) || id.endsWith('-')) {
    throw new Error(`site id must match ^[a-z0-9-]{1,13}$ and must not end with a hyphen: ${id}`);
  }
}

/** NIP-5A aggregate hash: sorted `<sha256> <path>\n` lines, SHA-256 in hex. */
function aggregateHash(files) {
  const seen = new Set();
  for (const file of files) {
    assertManifestPath(file.path);
    if (!/^[0-9a-f]{64}$/.test(file.sha256)) {
      throw new Error(`manifest hash is not lowercase hex for ${file.path}`);
    }
    if (seen.has(file.path)) throw new Error(`duplicate manifest path: ${file.path}`);
    seen.add(file.path);
  }
  const lines = files
    .map((file) => `${file.sha256} ${file.path}\n`)
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  return sha256Hex(Buffer.from(lines.join(''), 'utf8'));
}

/**
 * Walk `dir`, skipping excluded names, and follow symlinks so a file linked
 * from a published path is copied with its real bytes. Returns repo-relative
 * POSIX paths.
 */
async function listFiles(dir, root = dir, files = [], excludes = DEFAULT_EXCLUDES) {
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (excludes.has(entry.name)) continue;
    if (entry.name.endsWith('.map')) continue;
    const absolute = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await listFiles(absolute, root, files, excludes);
      continue;
    }
    // `isFile()` is false for symlinks, so stat() the target instead.
    const target = await stat(absolute).catch(() => null);
    if (!target?.isFile()) continue;
    files.push({
      absolute,
      relative: path.relative(root, absolute).split(path.sep).join('/'),
    });
  }
  return files;
}

/**
 * Point the embedded `<link rel=canonical>` and `og:url` metadata at the site
 * that is actually serving the document. The source files advertise
 * `https://plebs.app`, which would be a false claim on a gateway, so the build
 * rewrites them to the site root (or an explicit `--origin`).
 */
function rewriteDocumentUrls(html, root) {
  const setAttribute = (tag, name, value) =>
    tag.replace(
      new RegExp(`(\\b${name}\\s*=\\s*["'])[^"']*(["'])`, 'i'),
      (_match, open, close) => `${open}${value}${close}`,
    );

  return html.replace(/<link\b[^>]*>|<meta\b[^>]*>/gi, (tag) => {
    const attribute = (name) => {
      const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i'));
      return match ? match[1].toLowerCase() : null;
    };
    if (/^<link/i.test(tag) && attribute('rel') === 'canonical') {
      return setAttribute(tag, 'href', root);
    }
    if (/^<meta/i.test(tag) && attribute('property') === 'og:url') {
      return setAttribute(tag, 'content', root);
    }
    return tag;
  });
}

/** Relative `src`/`href` references that must resolve inside the bundle. */
function localReferences(html, documentPath) {
  const references = [];
  // Template literals inside inline scripts also look like `href="${x}"`;
  // drop script/style bodies (and comments) before reading attributes.
  const markup = html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '');
  const attribute = /\s(?:src|href)\s*=\s*["']([^"']+)["']/gi;
  for (const match of markup.matchAll(attribute)) {
    const value = match[1]?.trim();
    if (!value) continue;
    if (/^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\/)/i.test(value)) continue; // external, anchor, absolute
    const withoutQuery = value.split('#')[0].split('?')[0];
    if (!withoutQuery) continue;
    const base = path.posix.dirname(documentPath);
    references.push(path.posix.normalize(path.posix.join(base, withoutQuery)));
  }
  return references;
}

async function main() {
  const { values } = parseArgs({
    options: {
      src: { type: 'string' },
      out: { type: 'string' },
      manifest: { type: 'string' },
      id: { type: 'string' },
      title: { type: 'string' },
      origin: { type: 'string' },
    },
  });

  const srcDir = path.resolve(ROOT, values.src ?? '.');
  const outDir = path.resolve(ROOT, values.out ?? 'dist-nsite');
  const manifestPath = path.resolve(ROOT, values.manifest ?? 'dist-nsite.manifest.json');
  const siteId = values.id ?? 'plebs';
  const title = values.title ?? 'Plebs';
  assertSiteId(siteId);

  if (values.origin && !/^https?:\/\/[^/]+/i.test(values.origin)) {
    throw new Error(`--origin must be an http(s) URL, got: ${values.origin}`);
  }
  const canonicalRoot = values.origin ? `${values.origin.replace(/\/+$/, '')}/` : '/';

  // The previous manifest lives in the source tree; never publish it.
  const excludes = new Set(DEFAULT_EXCLUDES);
  if (manifestPath.startsWith(`${srcDir}${path.sep}`)) {
    excludes.add(path.relative(srcDir, manifestPath).split(path.sep)[0]);
  }

  const listed = await listFiles(srcDir, srcDir, [], excludes);
  if (listed.length === 0) throw new Error(`no files to publish in ${srcDir}`);

  await rm(outDir, { recursive: true, force: true });

  const files = [];
  const warnings = [];
  let totalBytes = 0;
  const payloads = new Map();

  for (const item of listed) {
    const source = await readFile(item.absolute);
    const isHtml = item.relative.endsWith('.html');
    const bytes = isHtml ? Buffer.from(rewriteDocumentUrls(source.toString('utf8'), canonicalRoot), 'utf8') : source;
    if (bytes.byteLength > MAX_FILE_BYTES) {
      throw new Error(`${item.relative} is ${formatBytes(bytes.byteLength)}, over the 10 MB upload cap`);
    }
    if (bytes.byteLength > WARN_FILE_BYTES) {
      warnings.push(`${item.relative} is ${formatBytes(bytes.byteLength)} and may be slow to fetch`);
    }
    const manifestPathValue = `/${item.relative}`;
    assertManifestPath(manifestPathValue);
    const sha256 = sha256Hex(bytes);
    files.push({ path: manifestPathValue, sha256, size: bytes.byteLength, type: mimeTypeFor(item.relative) });
    payloads.set(item.relative, bytes);
    totalBytes += bytes.byteLength;
  }

  files.sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0));

  // Fail loudly on a broken relative link: a gateway serves a 404 for it.
  const known = new Set(files.map((file) => file.path));
  for (const item of listed) {
    if (!item.relative.endsWith('.html')) continue;
    const html = payloads.get(item.relative).toString('utf8');
    const documentPath = `/${item.relative}`;
    for (const reference of localReferences(html, documentPath)) {
      if (!known.has(reference)) warnings.push(`${documentPath} references missing ${reference}`);
    }
  }

  for (const item of listed) {
    const destination = path.join(outDir, item.relative);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, payloads.get(item.relative));
  }

  const manifest = {
    schema: '1',
    kind: 35128,
    d: siteId,
    title,
    files,
    aggregate: aggregateHash(files),
    generatedAt: Math.floor(Date.now() / 1000),
    totalBytes,
    root: path.basename(outDir),
  };
  await writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const largest = [...files].sort((a, b) => b.size - a.size).slice(0, 3);
  console.log(`nsite artifact: ${path.relative(ROOT, outDir)}`);
  console.log(`  files      ${files.length}`);
  console.log(`  size       ${formatBytes(totalBytes)}`);
  console.log(`  site       ${siteId} (kind 35128)`);
  console.log(`  aggregate  ${manifest.aggregate}`);
  console.log(`  manifest   ${path.relative(ROOT, manifestPath)}`);
  console.log(`  largest    ${largest.map((file) => `${file.path} ${formatBytes(file.size)}`).join(', ')}`);
  for (const warning of warnings) console.log(`  warning    ${warning}`);
  console.log(`\nDeploy: nsyte deploy ${path.relative(ROOT, outDir)} --fallback=/index.html`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
