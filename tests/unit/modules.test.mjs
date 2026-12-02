import assert from 'node:assert/strict';
import test from 'node:test';

import { NIP71_SHORT_KIND, NIP71_VIDEO_KIND, RELAY_URLS } from '../../js/core/config.js';
import { escapeHtml, formatNumber, formatSats, formatSatsExact } from '../../js/core/utils.js';
import { countLeadingZeroBits } from '../../js/nostr/pow.js';

test('config keeps the NIP-71 kinds and relay list stable', () => {
    assert.equal(NIP71_VIDEO_KIND, 34235);
    assert.equal(NIP71_SHORT_KIND, 34236);
    assert.ok(Array.isArray(RELAY_URLS));
    assert.ok(RELAY_URLS.length > 0);
    assert.ok(RELAY_URLS.every((url) => url.startsWith('wss://')));
});

test('escapeHtml covers the characters used in templates', () => {
    assert.equal(
        escapeHtml('<img src="x" onerror=\'alert(1)\'>&'),
        '&lt;img src="x" onerror=\'alert(1)\'&gt;&amp;',
    );
    assert.equal(escapeHtml('safe text'), 'safe text');
});

test('formatNumber abbreviates thousands and millions', () => {
    assert.equal(formatNumber(999), '999');
    assert.equal(formatNumber(1500), '1.5K');
    assert.equal(formatNumber(2_400_000), '2.4M');
});

test('formatSats abbreviates and formatSatsExact groups digits', () => {
    assert.equal(formatSats(999), '999');
    assert.equal(formatSats(1500), '1.5K');
    assert.equal(formatSatsExact(1000), (1000).toLocaleString());
});

test('countLeadingZeroBits counts the nibble prefix', () => {
    assert.equal(countLeadingZeroBits('0'), 4);
    assert.equal(countLeadingZeroBits('00'), 8);
    assert.equal(countLeadingZeroBits('0f'), 4);
    assert.equal(countLeadingZeroBits('1f'), 3);
    assert.equal(countLeadingZeroBits('ffff'), 0);
});
