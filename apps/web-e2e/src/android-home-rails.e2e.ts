import { expect, test } from './fixtures';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });

test('@web Android home orders and scrolls unfinished and newly added film/series rails', async ({
    page,
}, testInfo) => {
    const catalog = JSON.parse(
        readFileSync(join(__dirname, 'fixtures/android-catalog.json'), 'utf8')
    );
    catalog.get_vod_streams = Array.from({ length: 14 }, (_, index) => ({
        ...catalog.get_vod_streams[0],
        stream_id: 11 + index,
        name: `Film ${index + 1}`,
        added: String(1793476800 + index * 100),
    }));
    catalog.get_series = [
        {
            ...catalog.get_series[0],
            name: 'Paused Series',
            last_modified: '1794000000',
        },
    ];
    await page.addInitScript(() => {
        (window as Window & { AndroidBridge?: unknown }).AndroidBridge = {
            play: () => undefined,
            registerTarget: () => 'catalog',
            setKeepScreenOn: () => undefined,
        };
    });
    await page.route('**/xtream?**', (route) => {
        const action =
            new URL(route.request().url()).searchParams.get('action') ||
            'account';
        return route.fulfill({
            json: { action, payload: catalog[action] || [] },
        });
    });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto('/');
    await page
        .getByRole('button', { name: 'Add playlist', exact: true })
        .first()
        .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: /Xtream credentials/i }).click();
    await dialog.locator('#title').fill('Home Test');
    await dialog.locator('#serverUrl').fill('http://10.0.2.2:4395');
    await dialog.locator('#username').fill('demo');
    await dialog.locator('#password').fill('demo');
    await dialog
        .getByRole('button', { name: 'Add playlist', exact: true })
        .click();
    await page.waitForURL(/xtreams.*vod/);
    const playlistId = decodeURIComponent(
        new URL(page.url()).pathname.split('/xtreams/')[1].split('/')[0]
    );
    await page.evaluate((playlistId) => {
        const viewedAt = new Date().toISOString();
        const recent = Array.from({ length: 14 }, (_, index) => ({
            id: `movie:${11 + index}`,
            viewedAt,
        }));
        recent.push({ id: 'series:21', viewedAt }, { id: 'live:31', viewedAt });
        localStorage.setItem(
            'xtream-recent-items',
            JSON.stringify({ [playlistId]: recent })
        );
        const positions = Array.from({ length: 14 }, (_, index) => ({
            contentXtreamId: 11 + index,
            contentType: 'vod',
            positionSeconds: index === 1 ? 3600 : index === 2 ? 0 : 900,
            durationSeconds: 3600,
            updatedAt: viewedAt,
        }));
        localStorage.setItem(
            'xtream-playback-positions',
            JSON.stringify({
                [playlistId]: [
                    ...positions,
                    {
                        contentXtreamId: 2101,
                        contentType: 'episode',
                        seriesXtreamId: 21,
                        seasonNumber: 1,
                        episodeNumber: 1,
                        positionSeconds: 500,
                        durationSeconds: 1800,
                        updatedAt: viewedAt,
                    },
                ],
            })
        );
    }, playlistId);
    await page.goto('/workspace/dashboard');
    const sources = page.locator('[data-test-id="android-home-sources"]');
    const continuing = page.locator(
        '[data-test-id="dashboard-continue-watching-rail"]'
    );
    const added = page.locator(
        '[data-test-id="dashboard-xtream-recently-added-rail"]'
    );
    await expect(continuing.locator('.rail__card')).toHaveCount(13);
    await expect(
        continuing.getByText('Paused Series', { exact: true })
    ).toHaveCount(1);
    await expect(continuing.getByText('Film 2', { exact: true })).toHaveCount(
        0
    );
    await expect(continuing.getByText('Film 3', { exact: true })).toHaveCount(
        0
    );
    await expect(
        continuing.getByText('Demo Canli', { exact: true })
    ).toHaveCount(0);
    await expect(added.locator('.rail__card')).toHaveCount(15);
    await expect(added.locator('.rail__card-title').first()).toHaveText(
        'Paused Series'
    );
    await expect(added.locator('.rail__card-title').nth(1)).toHaveText(
        'Film 14'
    );
    expect(
        await sources.evaluate(
            (el) =>
                !!(
                    el.compareDocumentPosition(
                        document.querySelector(
                            '[data-test-id="dashboard-continue-watching-rail"]'
                        )!
                    ) & Node.DOCUMENT_POSITION_FOLLOWING
                )
        )
    ).toBe(true);
    expect(
        await continuing.evaluate(
            (el) =>
                !!(
                    el.compareDocumentPosition(
                        document.querySelector(
                            '[data-test-id="dashboard-xtream-recently-added-rail"]'
                        )!
                    ) & Node.DOCUMENT_POSITION_FOLLOWING
                )
        )
    ).toBe(true);
    await expect(page.locator('lib-dashboard-hero')).toHaveCount(0);
    for (const width of [390, 915]) {
        await page.setViewportSize({
            width,
            height: width === 390 ? 844 : 412,
        });
        for (const rail of [continuing, added]) {
            const track = rail.locator('.rail__track');
            await track.scrollIntoViewIfNeeded();
            await expect
                .poll(() =>
                    track.evaluate((el) => el.scrollWidth - el.clientWidth)
                )
                .toBeGreaterThan(100);
            await track.evaluate((el) => {
                el.scrollLeft = 0;
            });
            await track.hover();
            await page.mouse.wheel(550, 0);
            await expect
                .poll(() => track.evaluate((el) => el.scrollLeft))
                .toBeGreaterThan(0);
        }
        await continuing.scrollIntoViewIfNeeded();
        await page.screenshot({
            path: testInfo.outputPath(`home-rails-${width}.png`),
        });
        await expect
            .poll(() =>
                page.evaluate(
                    () => document.documentElement.scrollWidth - innerWidth
                )
            )
            .toBeLessThanOrEqual(1);
    }
    await page.reload();
    await expect(continuing.locator('.rail__card')).toHaveCount(13);
    await expect(added.locator('.rail__card')).toHaveCount(15);
});
