import assert from 'node:assert/strict';
import test from 'node:test';

import {
    analyze,
    collectDeclaredGlobals,
    collectInlineHandlers,
    collectTopLevelSymbols,
    countReferences,
} from '../../tools/audit/app-graph.mjs';

test('collectInlineHandlers finds function calls and skips DOM plumbing', () => {
    const html = `
        <button onclick="showModal(); hideModal('x')">a</button>
        <button onclick="document.getElementById('x').focus()">b</button>
        <a onkeydown="handleKey(event)">c</a>
    `;
    const handlers = collectInlineHandlers(html);
    assert.deepEqual([...handlers.keys()].sort(), ['handleKey', 'hideModal', 'showModal']);
});

test('collectTopLevelSymbols records kind and line', () => {
    const source = [
        'const answer = 42;',
        'function greet(name) {',
        '    return name;',
        '}',
        'async function later() {}',
        'class Thing {}',
        'let counter = 0;',
    ].join('\n');
    const symbols = collectTopLevelSymbols(source);
    assert.deepEqual(symbols.get('answer'), { kind: 'variable', line: 1 });
    assert.deepEqual(symbols.get('greet'), { kind: 'function', line: 2 });
    assert.deepEqual(symbols.get('later'), { kind: 'function', line: 5 });
    assert.deepEqual(symbols.get('Thing'), { kind: 'class', line: 6 });
});

test('collectDeclaredGlobals reads a script-wide global header', () => {
    const source = '/* global alpha, beta */\nfunction alpha() {}';
    assert.deepEqual([...collectDeclaredGlobals(source)].sort(), ['alpha', 'beta']);
    assert.equal(collectDeclaredGlobals('no header').size, 0);
});

test('countReferences respects word boundaries', () => {
    const source = 'loadProfile(); loadProfiles(); const loadProfile = 1;';
    assert.equal(countReferences(source, 'loadProfile'), 2);
});

test('analyze separates dead declarations from HTML callers', () => {
    const scripts = [{
        file: 'app.js',
        source: [
            'function usedByHtml() {}',
            'function usedByJs() {}',
            'function orphan() {}',
            'usedByJs();',
        ].join('\n'),
    }];
    const html = '<button onclick="usedByHtml()">go</button><button onclick="missing()">no</button>';
    const report = analyze({ html, scripts });
    assert.deepEqual(report.missingInline, ['missing']);
    assert.deepEqual(report.dead.map((item) => item.name), ['orphan']);
});
