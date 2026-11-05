import { expect, test } from './fixtures';
import {
    importPlaylist,
    serveClip,
    startClip,
} from './player-settings-panel.fixture';

test.use({ serviceWorkers: 'block' });

test('@web @playback Android web engines use bridge URLs and release replaced streams', async ({
    page,
}) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
        const android = window as Window & {
            __ANDROID_BRIDGE_TOKEN__?: string;
            AndroidBridge?: unknown;
            streamRegistrations?: string[][];
            streamReleases?: string[];
        };
        android.__ANDROID_BRIDGE_TOKEN__ = 'stream-token';
        android.streamRegistrations = [];
        android.streamReleases = [];
        android.AndroidBridge = {
            registerStream: (...args: string[]) => {
                android.streamRegistrations!.push(args);
                return `http://127.0.0.1:4381/${android.streamRegistrations!.length}/clip.mp4`;
            },
            releaseStream: (url: string) => android.streamReleases!.push(url),
            play: () => undefined,
            setKeepScreenOn: () => undefined,
        };
    });
    // Emulate only the JS/native boundary here; Java tests exercise the actual
    // loopback HTTP server with redirects, manifests, ranges and cancellation.
    await serveClip(page, 'http://127.0.0.1:4381');
    await importPlaylist(page);
    const { view } = await startClip(page);
    for (const engine of ['html5', 'artplayer']) {
        await view.hover();
        await view
            .locator('[data-test-id="player-controls-settings-button"]')
            .click();
        await view.locator(`[data-test-id="player-engine-${engine}"]`).click();
        await expect
            .poll(() =>
                view
                    .locator('video')
                    .evaluate(
                        (video: HTMLVideoElement) =>
                            video.readyState >= 2 &&
                            video.currentSrc.startsWith(
                                'http://127.0.0.1:4381/'
                            )
                    )
            )
            .toBe(true);
    }
    const calls = await page.evaluate(() => {
        const android = window as Window & {
            streamRegistrations?: string[][];
            streamReleases?: string[];
        };
        return {
            registered: android.streamRegistrations!,
            released: android.streamReleases!,
        };
    });
    expect(calls.registered.length).toBeGreaterThanOrEqual(3);
    for (const registration of calls.registered) {
        expect(registration[0]).toBe(
            'https://player-settings-fixture.local/clip.mp4'
        );
        expect(registration[2]).toBe('stream-token');
    }
    expect(calls.released.length).toBe(calls.registered.length - 1);
    await page.locator('a[href="/workspace/settings"]').click();
    await expect
        .poll(() =>
            page.evaluate(
                () =>
                    (window as Window & { streamReleases?: string[] })
                        .streamReleases?.length
            )
        )
        .toBe(calls.registered.length);
});
