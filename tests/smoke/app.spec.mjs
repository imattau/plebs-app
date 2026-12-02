import { expect, test } from '@playwright/test';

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
        showLoginModal: typeof window.showLoginModal,
        toggleSidebar: typeof window.toggleSidebar,
        changeLanguage: typeof window.changeLanguage,
    }));
    expect(surface).toEqual({
        showLoginModal: 'function',
        toggleSidebar: 'function',
        changeLanguage: 'function',
    });
    expect(errors).toEqual([]);
});

test('login modal opens and closes', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.showLoginModal());
    await expect(page.locator('#loginModal')).toHaveClass(/active/);
    await page.evaluate(() => window.hideLoginModal());
    await expect(page.locator('#loginModal')).not.toHaveClass(/active/);
});

test('theme toggle flips the document theme', async ({ page }) => {
    await page.goto('/');
    const before = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
    await page.evaluate(() => window.toggleTheme());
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
