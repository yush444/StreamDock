const path = require('node:path');
const { defineConfig } = require('@playwright/test');
module.exports = defineConfig({
    testDir: path.join(__dirname, '../apps/web-e2e/src'),
    testMatch: ['android-home-catalog.e2e.ts', 'android-live-layout.e2e.ts', 'android-stream-transport.e2e.ts', 'android-player-controls.e2e.ts', 'streamdock-brand.e2e.ts', 'android-home-rails.e2e.ts'], workers: 1, retries: 0,
    reporter:'list',
    outputDir: path.join(__dirname, '../dist/mobile-tests'),
    use: { baseURL: 'http://127.0.0.1:4379', channel: 'msedge', headless: true, locale: 'en-US', actionTimeout: 15000, trace: 'retain-on-failure' },
    webServer: { command: '"' + process.execPath + '" "' + path.join(__dirname, 'mobile-server.cjs') + '"', url: 'http://127.0.0.1:4379', timeout: 30000, reuseExistingServer: false },
});
