import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from './fixtures';

const catalog = JSON.parse(
    readFileSync(join(__dirname, 'fixtures/android-catalog.json'), 'utf8')
) as Record<string, unknown>;

test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript((data) => {
        const streamDock = {
            async postMessage(request: { operation: string; url?: string }) {
                if (request.operation === 'keepAwake') return '';
                const url = new URL(request.url!);
                if (url.href === 'https://example.test/test.m3u') {
                    return '#EXTM3U\n#EXTINF:-1,Test Channel\nhttps://example.test/test.m3u8';
                }
                if (
                    url.pathname !== '/demo/player_api.php' ||
                    url.searchParams.get('username') !== 'demo' ||
                    url.searchParams.get('password') !== 'demo'
                ) {
                    throw new Error('Unexpected request');
                }
                return JSON.stringify(
                    data[url.searchParams.get('action') || 'account'] ?? []
                );
            },
        };
        Object.defineProperty(window, 'webkit', {
            value: { messageHandlers: { streamDock } },
            configurable: true,
        });
    }, catalog);
    await page.route('**/provider-targets', (route) => route.abort());
    await page.goto('/');
    await page
        .getByRole('button', { name: 'Add playlist', exact: true })
        .first()
        .click();
});

test('@web iOS imports Xtream, rotates and recalls a saved list', async ({
    page,
}, info) => {
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: /Xtream credentials/i }).click();
    await dialog.locator('#title').fill('StreamDock test');
    await dialog.locator('#serverUrl').fill('https://example.test/demo');
    await dialog.locator('#username').fill('demo');
    await dialog.locator('#password').fill('demo');
    await dialog
        .getByRole('button', { name: 'Add playlist', exact: true })
        .click();
    await expect(page.getByText('Demo Film', { exact: true })).toBeVisible({
        timeout: 15000,
    });
    const nav = page.locator('[data-test-id="android-phone-nav"]');
    await nav.getByRole('link', { name: 'Series' }).click();
    await expect(page.getByText('Demo Dizi', { exact: true })).toBeVisible();
    await page.setViewportSize({ width: 844, height: 390 });
    await nav.getByRole('link', { name: 'Live TV' }).click();
    await page
        .locator('[data-test-id="android-live-category"]')
        .filter({ hasText: 'Test Canli' })
        .click();
    await expect(page.getByText('Demo Canli', { exact: true })).toBeVisible();
    await page.screenshot({ path: info.outputPath('live.png') });
    await nav.getByRole('link', { name: 'Home', exact: true }).click();
    await page.reload();
    await expect(
        page
            .locator('.home-source-card--saved')
            .filter({ hasText: 'StreamDock test' })
    ).toBeVisible();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(nav).toBeVisible();
    await page.screenshot({ path: info.outputPath('home.png') });
});

test('@web iOS imports an M3U URL through the native message handler', async ({
    page,
}) => {
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: /^M3U URL/ }).click();
    await dialog
        .locator('input[formControlName="playlistUrl"]')
        .fill('https://example.test/test.m3u');
    await dialog
        .getByRole('button', { name: 'Add playlist', exact: true })
        .click();
    const channel = page.getByRole('button', { name: /Test Channel/ });
    await expect(channel).toBeVisible({ timeout: 15000 });
    await page.route('https://example.test/test.m3u8', (route) =>
        route.abort()
    );
    await channel.click();
    const video = page.locator('app-html-video-player video');
    await expect(video).toHaveAttribute('playsinline', '');
});
