#!/usr/bin/env node
/**
 * Report the implicit-global surface of the classic scripts.
 *
 * Plebs currently loads `app.js` as a plain script, so every top-level
 * function is a global that `index.html` inline handlers and `peertube.js`
 * can call by name. That makes "is this function dead?" hard to answer and
 * makes the move to ES modules risky.
 *
 * This tool answers three questions:
 *  - which functions does `index.html` call from inline handlers?
 *  - what does each classic script declare at the top level, and how often is
 *    each name referenced?
 *  - which declarations are neither referenced by JavaScript nor by HTML
 *    (dead-code candidates) or referenced by HTML but missing?
 *
 * Run with `npm run audit`; add `--json` for machine-readable output.
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');

const DEFAULT_SCRIPTS = ['app.js', 'peertube.js'];
const INLINE_EVENT = /\son[a-z]+\s*=\s*"([^"]*)"/gi;
const CALL = /(?<![\w.$])([A-Za-z_$][\w$]*)\s*\(/g;
const NON_FUNCTIONS = new Set(['getElementById', 'this', 'window', 'document', 'return', 'if', 'for', 'while', 'typeof']);

export function collectInlineHandlers(html) {
    const handlers = new Map();
    for (const match of html.matchAll(INLINE_EVENT)) {
        const source = match[1];
        for (const call of source.matchAll(CALL)) {
            const name = call[1];
            if (NON_FUNCTIONS.has(name)) continue;
            if (!handlers.has(name)) handlers.set(name, new Set());
            handlers.get(name).add(source.trim());
        }
    }
    return handlers;
}

export function collectTopLevelSymbols(source) {
    const symbols = new Map();
    const lines = source.split('\n');
    const declaration = /^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)|^(?:const|let|var|class)\s+([A-Za-z_$][\w$]*)/;
    lines.forEach((line, index) => {
        const match = line.match(declaration);
        if (!match) return;
        const name = match[1] ?? match[2];
        if (symbols.has(name)) return; // first declaration wins
        symbols.set(name, {
            kind: match[1] ? 'function' : line.startsWith('class') ? 'class' : 'variable',
            line: index + 1,
        });
    });
    return symbols;
}

export function collectDeclaredGlobals(source) {
    const names = new Set();
    const header = source.match(/\/\*\s*global\s+([\s\S]*?)\*\//i);
    if (!header) return names;
    for (const name of header[1].split(',')) {
        const cleaned = name.trim().split(/\s+/)[0];
        if (cleaned) names.add(cleaned);
    }
    return names;
}

function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function countReferences(source, name) {
    const pattern = new RegExp(`(?<![\\w$])${escapeRegExp(name)}(?![\\w$])`, 'g');
    return (source.match(pattern) ?? []).length;
}

export function analyze({ html, scripts }) {
    const inlineHandlers = collectInlineHandlers(html);
    const inlineGlobals = new Set();
    for (const script of scripts) {
        for (const name of collectDeclaredGlobals(script.source)) inlineGlobals.add(name);
    }

    const declarations = new Map();
    for (const script of scripts) {
        for (const [name, info] of collectTopLevelSymbols(script.source)) {
            declarations.set(name, { ...info, file: script.file, references: countReferences(script.source, name) });
        }
    }

    const missingInline = [...inlineHandlers.keys()].filter((name) => !declarations.has(name) && !inlineGlobals.has(name));

    const dead = [];
    for (const [name, info] of declarations) {
        if (info.references > 1) continue;
        if (inlineHandlers.has(name) || inlineGlobals.has(name)) continue;
        dead.push({ name, ...info });
    }

    return {
        htmlHandlerCount: [...html.matchAll(INLINE_EVENT)].length,
        inlineGlobals: [...inlineHandlers.keys()].sort(),
        inlineGlobalCount: inlineHandlers.size,
        declarations,
        missingInline,
        dead: dead.sort((a, b) => a.file.localeCompare(b.file) || a.line - b.line),
    };
}

async function main() {
    const json = process.argv.includes('--json');
    const scripts = await Promise.all(DEFAULT_SCRIPTS.map(async (file) => ({
        file,
        source: await readFile(path.resolve(ROOT, file), 'utf8'),
    })));
    const html = await readFile(path.resolve(ROOT, 'index.html'), 'utf8');
    const report = analyze({ html, scripts });

    if (json) {
        console.log(JSON.stringify({
            htmlHandlerCount: report.htmlHandlerCount,
            inlineGlobalCount: report.inlineGlobalCount,
            inlineGlobals: report.inlineGlobals,
            missingInline: report.missingInline,
            declarations: [...report.declarations.entries()].map(([name, info]) => ({ name, ...info })),
            dead: report.dead,
        }, null, 2));
        return;
    }

    console.log(`inline handlers: ${report.htmlHandlerCount} calls to ${report.inlineGlobalCount} functions`);
    console.log(`top-level declarations: ${report.declarations.size}`);
    console.log('');

    if (report.missingInline.length > 0) {
        console.log('HTML calls not declared in a script (or in a /* global */ header):');
        for (const name of report.missingInline) console.log(`  ${name}`);
        console.log('');
    }

    const byFile = new Map();
    for (const candidate of report.dead) {
        if (!byFile.has(candidate.file)) byFile.set(candidate.file, []);
        byFile.get(candidate.file).push(candidate);
    }
    console.log(`dead-code candidates (no JS reference and no HTML reference): ${report.dead.length}`);
    for (const [file, candidates] of byFile) {
        console.log(`  ${file}`);
        for (const candidate of candidates) {
            console.log(`    ${String(candidate.line).padStart(6)}  ${candidate.kind.padEnd(8)}  ${candidate.name}`);
        }
    }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    main().catch((error) => {
        console.error(error instanceof Error ? error.message : error);
        process.exit(1);
    });
}
