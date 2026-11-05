import { expect, test } from './fixtures';
import {
    importPlaylist,
    serveClip,
    startClip,
} from './player-settings-panel.fixture';

test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });

test('@web @playback Android taps restore Video.js controls and the gear switches players', async ({
    page,
}, testInfo) => {
    test.setTimeout(120_000);
    await page.addInitScript(() => {
        const android = window as Window & {
            AndroidBridge?: {
                play: (...args: string[]) => void;
                setKeepScreenOn: (active: boolean) => void;
            };
            __ANDROID_BRIDGE_TOKEN__?: string;
            nativeCalls?: string[][];
            awakeCalls?: boolean[];
        };
        android.nativeCalls = [];
        android.awakeCalls = [];
        android.__ANDROID_BRIDGE_TOKEN__ = 'test-bridge-token';
        android.AndroidBridge = {
            play: (...args) => {
                android.nativeCalls!.push(args);
                document
                    .querySelectorAll('video')
                    .forEach((video) => video.pause());
            },
            setKeepScreenOn: (active) => android.awakeCalls!.push(active),
        };
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await serveClip(page);
    await importPlaylist(page);
    const { view, video, controls } = await startClip(page);
    await video.evaluate((element: HTMLVideoElement) => {
        element.loop = true;
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await controls.locator('[data-test-id="player-controls-play"]').tap();
    await page.mouse.move(1, 1);
    const bar = controls.locator('.player-controls__bar');
    await expect(bar).not.toHaveClass(/player-controls__bar--visible/, {
        timeout: 10_000,
    });
    await expect(controls.locator('.player-controls__corner')).not.toHaveClass(
        /player-controls__corner--visible/
    );
    await expect
        .poll(() =>
            page.evaluate(() =>
                (window as Window & { awakeCalls?: boolean[] }).awakeCalls?.at(
                    -1
                )
            )
        )
        .toBe(true);
    await page.screenshot({ path: testInfo.outputPath('controls-hidden.png') });
    await view.tap({ position: { x: 120, y: 65 } });
    await expect(bar).toHaveClass(/player-controls__bar--visible/);
    await page.screenshot({
        path: testInfo.outputPath('controls-revealed.png'),
    });
    await expect
        .poll(() =>
            video.evaluate((element: HTMLVideoElement) => element.paused)
        )
        .toBe(false);
    // One tap is processed once even when the browser also emits a click.
    await page.waitForTimeout(350);
    await expect(bar).toHaveClass(/player-controls__bar--visible/);
    await view.tap({ position: { x: 120, y: 65 } });
    await expect(bar).not.toHaveClass(/player-controls__bar--visible/);
    await view.tap({ position: { x: 120, y: 65 } });
    const gear = controls.locator(
        '[data-test-id="player-controls-settings-button"]'
    );
    await expect(controls.locator('.player-controls__corner')).toHaveClass(
        /player-controls__corner--visible/
    );
    await expect(
        controls.locator(
            '.player-controls__bar [data-test-id="player-controls-settings-button"]'
        )
    ).toHaveCount(0);
    await expect(gear.locator('mat-icon')).toHaveText('settings');
    await expect(view.locator('app-android-player-action')).toHaveCount(0);
    await gear.tap();
    const picker = controls.locator('[data-test-id="player-settings-engine"]');
    await expect(picker.getByRole('radio')).toHaveCount(4);
    await page.screenshot({ path: testInfo.outputPath('android-picker.png') });
    await picker.locator('[data-test-id="player-engine-android"]').tap();
    await expect
        .poll(() =>
            page.evaluate(
                () =>
                    (window as Window & { nativeCalls?: string[][] })
                        .nativeCalls?.length
            )
        )
        .toBe(1);
    const calls = await page.evaluate(
        () => (window as Window & { nativeCalls?: string[][] }).nativeCalls!
    );
    expect(calls[0][0]).toContain('player-settings-fixture.local/clip.mp4');
    expect(calls[0][3]).toBe('test-bridge-token');
    await expect
        .poll(() =>
            page.evaluate(() =>
                (window as Window & { awakeCalls?: boolean[] }).awakeCalls?.at(
                    -1
                )
            )
        )
        .toBe(false);
    // Park the emulated mouse away from the fullscreen channel-list hot zone.
    await page.mouse.move(389, 843);
    await controls
        .getByRole('button', { name: 'Enter fullscreen', exact: true })
        .tap();
    await expect
        .poll(() => page.evaluate(() => document.fullscreenElement?.tagName))
        .toBe('APP-WEB-PLAYER-VIEW');
    await gear.tap();
    await picker.locator('[data-test-id="player-engine-html5"]').tap();
    await expect(view.locator('app-html-video-player')).toBeVisible();
    await expect
        .poll(() => page.evaluate(() => document.fullscreenElement?.tagName))
        .toBe('APP-WEB-PLAYER-VIEW');
    const htmlControls = view.locator('app-player-controls');
    await htmlControls
        .locator('[data-test-id="player-controls-settings-button"]')
        .tap();
    await expect(
        htmlControls.locator('[data-test-id="player-engine-html5"]')
    ).toHaveAttribute('aria-checked', 'true');
});
