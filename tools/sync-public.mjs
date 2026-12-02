#!/usr/bin/env node
/**
 * Keep `public/` in sync with the files served from the repository root.
 *
 * The Shakespeare preview (and some static hosts) read assets from `public/`
 * only, so every runtime file needs a copy there. The root file is always the
 * source of truth; this script copies it across and can verify the copies in
 * CI with `--check`.
 */
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const PUBLIC = path.join(ROOT, 'public');

const FILES = [
    'app.js',
    'nostr.js',
    'peertube.js',
    'styles.css',
    'vendor/nostrify.js',
];

const DIRECTORIES = ['images', 'js'];

async function listFiles(dir, base = dir, files = []) {
    const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
    for (const entry of entries) {
        const absolute = path.join(dir, entry.name);
        if (entry.isDirectory()) {
            await listFiles(absolute, base, files);
        } else if (entry.isFile()) {
            files.push(path.relative(base, absolute).split(path.sep).join('/'));
        }
    }
    return files;
}

async function main() {
    const check = process.argv.includes('--check');
    const wants = [];

    for (const file of FILES) {
        const absolute = path.join(ROOT, file);
        const info = await stat(absolute).catch(() => null);
        if (info?.isFile()) wants.push(file);
    }
    for (const directory of DIRECTORIES) {
        const absolute = path.join(ROOT, directory);
        const info = await stat(absolute).catch(() => null);
        if (!info?.isDirectory()) continue;
        for (const relative of await listFiles(absolute)) {
            wants.push(`${directory}/${relative}`);
        }
    }

    const stale = [];
    for (const relative of wants) {
        const source = await readFile(path.join(ROOT, relative));
        const destination = path.join(PUBLIC, relative);
        const current = await readFile(destination).catch(() => null);
        const matches = current && current.equals(source);
        if (matches) continue;
        stale.push(relative);
        if (check) continue;
        await mkdir(path.dirname(destination), { recursive: true });
        await writeFile(destination, source);
    }

    if (check) {
        if (stale.length > 0) {
            console.error(`public/ is out of date (${stale.length} file${stale.length === 1 ? '' : 's'}): ${stale.join(', ')}`);
            console.error('Run `npm run sync:public`.');
            process.exit(1);
        }
        console.log(`public/ is in sync (${wants.length} files).`);
        return;
    }

    console.log(`public/ synced (${stale.length} updated, ${wants.length} checked).`);
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
});
