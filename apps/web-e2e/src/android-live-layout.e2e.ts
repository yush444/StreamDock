import { expect, test } from './fixtures';
import { serveClip } from './player-settings-panel.fixture';
import {
    addLiveFormatPortal,
    configureLiveFormat,
    liveChannels,
} from './xtream-live-format.fixture';

test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });

for (const theme of ['dark-theme', 'light-theme']) {
    test(`@web @playback Android live portrait and landscape ${theme}`, async ({
        page,
    }, testInfo) => {
        test.setTimeout(120_000);
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.addInitScript(() => {
            const android = window as Window & {
                AndroidBridge?: unknown;
                __ANDROID_BRIDGE_TOKEN__?: string;
            };
            android.__ANDROID_BRIDGE_TOKEN__ = 'mobile-layout';
            android.AndroidBridge = {
                play: () => undefined,
                registerTarget: () => 'fixture',
                registerStream: () => 'http://127.0.0.1:4381/clip.mp4',
                releaseStream: () => undefined,
                setKeepScreenOn: () => undefined,
            };
        });
        await page.route('**/xtream?**', (route) => {
            const action = new URL(route.request().url()).searchParams.get(
                'action'
            );
            let payload: unknown = [];
            if (!action)
                payload = {
                    user_info: {
                        auth: 1,
                        status: 'Active',
                        username: 'mobile',
                        password: 'mobile',
                        allowed_output_formats: ['m3u8', 'ts'],
                    },
                    server_info: {
                        url: 'localhost',
                        port: '3211',
                        server_protocol: 'http',
                    },
                };
            if (action === 'get_live_categories')
                payload = [
                    {
                        category_id: '1',
                        category_name: 'TR Ulusal',
                        parent_id: 0,
                    },
                    {
                        category_id: '2',
                        category_name: 'Diger Kanallar',
                        parent_id: 0,
                    },
                ];
            if (action === 'get_live_streams')
                payload = [1, 2].map((id) => ({
                    num: id,
                    stream_id: id + 100,
                    name: `Demo Kanal ${id}`,
                    category_id: String(id),
                    stream_type: 'live',
                    stream_icon: '',
                    tv_archive: 0,
                    epg_channel_id: `demo${id}`,
                }));
            if (action?.includes('epg') || action === 'get_simple_data_table')
                payload = { epg_listings: [] };
            return route.fulfill({ json: { action, payload } });
        });
        await serveClip(page, 'http://127.0.0.1:4381');
        await page.goto('/');
        await configureLiveFormat(page, 'html5');
        await addLiveFormatPortal(page);
        await liveChannels(page).first().click();
        const view = page.locator('app-web-player-view');
        await expect
            .poll(() =>
                view
                    .locator('video')
                    .evaluate((v: HTMLVideoElement) => v.readyState)
            )
            .toBeGreaterThan(1);
        await page.evaluate((theme) => {
            document.body.classList.remove('dark-theme', 'light-theme');
            document.body.classList.add(theme);
        }, theme);
        await page.setViewportSize({ width: 390, height: 844 });
        const layout = page.locator('app-live-stream-layout');
        const header = page.locator('app-workspace-shell-header');
        await expect(header).toBeHidden();
        const playerBox = await view.boundingBox();
        const channelsBox = await layout.locator('.sidebar').boundingBox();
        expect(playerBox!.y + playerBox!.height).toBeLessThanOrEqual(
            channelsBox!.y + 2
        );
        const info = layout.locator('[data-test-id="mobile-programme-toggle"]');
        await expect(info).toBeVisible();
        await expect(layout.locator('.epg')).toBeHidden();
        await info.click();
        await expect(layout.locator('.epg')).toBeVisible();
        await info.click();
        await expect(layout.locator('.epg')).toBeHidden();
        const categories = layout
            .locator('[data-test-id="mobile-live-categories"]')
            .first();
        await categories.click();
        const drawer = page.locator('app-workspace-shell-context-sidebar');
        await expect(drawer).toHaveClass(/drawer-open/);
        await expect
            .poll(async () => Math.round((await drawer.boundingBox())!.x))
            .toBe(0);
        await expect(
            drawer.locator('[data-test-id="mobile-source-switcher"]')
        ).toBeVisible();
        await page.screenshot({
            path: testInfo.outputPath(`portrait-categories-${theme}.png`),
        });
        await drawer.locator('[data-test-id="context-drawer-close"]').click();
        await expect(drawer).toBeHidden();
        await page.screenshot({
            path: testInfo.outputPath(`portrait-player-${theme}.png`),
        });
        await page.setViewportSize({ width: 915, height: 412 });
        await categories.click();
        await expect(drawer).toHaveClass(/drawer-open/);
        await expect
            .poll(async () => Math.round((await drawer.boundingBox())!.x))
            .toBe(0);
        await drawer
            .locator('.category-item')
            .filter({ hasText: 'Diger Kanallar' })
            .click();
        await expect(drawer).not.toHaveClass(/drawer-open/);
        await expect(drawer).toBeHidden();
        await expect(header).toBeHidden();
        await expect(liveChannels(page).first()).toContainText('Demo Kanal 2');
        await page.screenshot({
            path: testInfo.outputPath(`landscape-${theme}.png`),
        });
        // The settings route retains its header and a reachable landscape drawer.
        await page.goto('/workspace/settings/playback');
        await expect(header).toBeVisible();
        await expect(header.locator('.command-trigger')).toBeHidden();
        await expect(header.locator('.shortcuts-trigger')).toBeHidden();
        await header.locator('[data-test-id="context-drawer-toggle"]').click();
        await expect(drawer).toHaveClass(/drawer-open/);
        await expect(
            page.locator('[data-test-id="context-drawer-backdrop"]')
        ).toBeVisible();
    });
}
