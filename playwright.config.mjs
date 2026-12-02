import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
    testDir: './tests/smoke',
    fullyParallel: false,
    forbidOnly: Boolean(process.env.CI),
    retries: 0,
    timeout: 45_000,
    expect: { timeout: 10_000 },
    reporter: [['list']],
    use: {
        baseURL: 'http://127.0.0.1:4175',
        trace: 'off',
        video: 'off',
        screenshot: 'off',
    },
    webServer: {
        command: 'node tools/nsite/build.mjs && node tools/nsite/serve.mjs --port 4175',
        url: 'http://127.0.0.1:4175/',
        reuseExistingServer: false,
        timeout: 30_000,
    },
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    ],
});
