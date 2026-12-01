#!/usr/bin/env node
/**
 * A host-local stand-in for a NIP-5A gateway: serves only files listed in the
 * manifest, at their manifest paths, and refuses a blob whose bytes no longer
 * match its recorded hash. Plebs routes with `#/...`, so the fallback exists
 * for deep links and for gateways that pre-load `/index.html`.
 */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const FALLBACK = '/index.html';

function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

async function loadManifest(manifestPath) {
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  if (manifest.schema !== '1' || !Array.isArray(manifest.files)) {
    throw new Error(`not an nsite manifest: ${manifestPath}`);
  }
  const root = path.resolve(path.dirname(manifestPath), manifest.root);
  const rootStat = await stat(root).catch(() => null);
  if (!rootStat?.isDirectory()) throw new Error(`manifest root is missing: ${root}`);
  return { manifest, root };
}

/** Exact path, then `index.html` for directory paths, then the app shell. */
function resolveRequest(byPath, requestUrl) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(requestUrl, 'http://nsite.invalid').pathname);
  } catch {
    return null;
  }
  let candidate = pathname.endsWith('/') ? `${pathname}index.html` : pathname;
  if (byPath.has(candidate)) return { file: byPath.get(candidate), status: 200 };
  // A missing asset should stay a plain 404; only document routes get the shell.
  const isAsset = /\.[a-z0-9]+$/i.test(pathname) && !pathname.endsWith('.html');
  if (!isAsset && byPath.has(FALLBACK)) return { file: byPath.get(FALLBACK), status: 404 };
  return null;
}

function safePath(root, manifestPathValue) {
  const resolved = path.resolve(root, manifestPathValue.replace(/^\/+/, ''));
  const prefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  return resolved.startsWith(prefix) ? resolved : null;
}

async function main() {
  const { values } = parseArgs({
    options: {
      manifest: { type: 'string' },
      port: { type: 'string' },
    },
  });

  const manifestPath = path.resolve(ROOT, values.manifest ?? 'dist-nsite.manifest.json');
  const { manifest, root } = await loadManifest(manifestPath);
  const byPath = new Map(manifest.files.map((file) => [file.path, file]));
  const cache = new Map();

  const readBlob = async (file) => {
    const cached = cache.get(file.path);
    if (cached) return cached;
    const absolute = safePath(root, file.path);
    if (!absolute) return null;
    const bytes = await readFile(absolute).catch(() => null);
    if (!bytes) return null;
    if (sha256Hex(bytes) !== file.sha256) {
      console.error(`hash mismatch for ${file.path}; rebuild the nsite artifact`);
      return null;
    }
    cache.set(file.path, bytes);
    return bytes;
  };

  const server = createServer((request, response) => {
    void (async () => {
      const url = request.url ?? '/';
      const resolved = resolveRequest(byPath, url);
      if (!resolved) {
        response.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('not found');
        return;
      }
      const bytes = await readBlob(resolved.file);
      if (!bytes) {
        response.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
        response.end('blob unavailable');
        return;
      }
      const isHtml = resolved.file.type.startsWith('text/html');
      response.writeHead(resolved.status, {
        'Content-Type': resolved.file.type,
        'Content-Length': String(bytes.byteLength),
        'Cache-Control': isHtml ? 'no-store' : 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
      });
      if (request.method === 'HEAD') response.end();
      else response.end(bytes);
    })().catch((error) => {
      console.error(error);
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  });

  const port = values.port ? Number(values.port) : 4174;
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  const boundPort = typeof address === 'object' && address ? address.port : port;

  console.log(`nsite preview: http://${manifest.d}.localhost:${boundPort}/`);
  console.log(`${manifest.files.length} files, aggregate ${manifest.aggregate}`);
  console.log('Ctrl+C to stop.');

  const stop = () => server.close(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
