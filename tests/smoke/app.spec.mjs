import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';

import { collectInlineHandlers } from '../../tools/audit/app-graph.mjs';

const HTML = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const INLINE_GLOBALS = [...collectInlineHandlers(HTML).keys()];
const PEERTUBE_GLOBALS = readFileSync(new URL('../../peertube.js', import.meta.url), 'utf8')
    .match(/\/\*\s*global\s+([\s\S]*?)\*\//)[1]
    .split(',')
    .map((name) => name.trim().split(/\s+/)[0])
    .filter(Boolean);

/**
 * Smoke tests for the built nsite artifact.
 *
 * They deliberately avoid relay content: the point is that the shell loads,
 * the implicit-global surface still answers, and the static routes render.
 * External HTTP is blocked so a slow CDN or relay cannot make CI flaky.
 */
async function blockExternalHttp(context) {
    await context.route('**/*', (route) => {
        const url = new URL(route.request().url());
        if (url.hostname === '127.0.0.1' || url.hostname === 'localhost') {
            return route.continue();
        }
        return route.abort();
    });
}

function collectPageErrors(page) {
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    return errors;
}

test.beforeEach(async ({ context }) => {
    await blockExternalHttp(context);
});

test('shell loads and exposes the legacy globals', async ({ page }) => {
    const errors = collectPageErrors(page);
    await page.goto('/');
    await expect(page).toHaveTitle(/Plebs/);
    await expect(page.locator('#mainContent')).toBeVisible();

    const surface = await page.evaluate(() => ({
        showConnectModal: typeof window.showConnectModal,
        toggleSidebar: typeof window.toggleSidebar,
        changeLanguage: typeof window.changeLanguage,
    }));
    expect(surface).toEqual({
        showConnectModal: 'function',
        toggleSidebar: 'function',
        changeLanguage: 'function',
    });

    const missing = await page.evaluate(
        (names) => names.filter((name) => typeof window[name] !== 'function'),
        INLINE_GLOBALS,
    );
    expect(missing).toEqual([]);

    const missingPeertube = await page.evaluate(
        (names) => names.filter((name) => typeof window[name] === 'undefined'),
        PEERTUBE_GLOBALS,
    );
    expect(missingPeertube).toEqual([]);
    expect(errors).toEqual([]);
});

test('login modal opens and closes', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.showPrivateKeyModal());
    await expect(page.locator('#privateKeyModal')).toHaveClass(/active/);
    await page.evaluate(() => window.hidePrivateKeyModal());
    await expect(page.locator('#privateKeyModal')).not.toHaveClass(/active/);
});

test('theme toggle flips the document theme', async ({ page }) => {
    await page.goto('/');
    const before = await page.evaluate(() => {
        const current = document.documentElement.getAttribute('data-theme');
        document.getElementById('darkModeToggle').checked = current !== 'dark';
        window.handleDarkModeToggle();
        return current;
    });
    const after = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    expect(after).not.toBe(before);
});

test('language switch updates translations', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.changeLanguage('es'));
    await expect(page.locator('html')).toHaveAttribute('lang', 'es');
    await expect(page.locator('[data-i18n="nav.home"]').first()).toContainText('Inicio');
    await page.evaluate(() => window.changeLanguage('en'));
});

test('about and faq routes render', async ({ page }) => {
    await page.goto('/#/about');
    await expect(page.locator('#mainContent')).toContainText('About Plebs');
    await page.goto('/#/faq');
    await expect(page.locator('#mainContent')).toContainText('Frequently Asked Questions');
});
