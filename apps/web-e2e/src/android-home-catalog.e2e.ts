import { expect, test } from './fixtures';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const catalog = JSON.parse(
    readFileSync(join(__dirname, 'fixtures/android-catalog.json'), 'utf8')
) as Record<string, unknown>;
test.use({ hasTouch: true, isMobile: true, serviceWorkers: 'block' });

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.addInitScript(() => {
        (window as Window & { AndroidBridge?: unknown }).AndroidBridge = {
            play: () => undefined,
            registerTarget: () => 'catalog',
            setKeepScreenOn: () => undefined,
        };
    });
    await page.route('**/xtream?**', (route) => {
        const action = new URL(route.request().url()).searchParams.get(
            'action'
        );
        return route.fulfill({
            json: { action, payload: catalog[action || 'account'] || [] },
        });
    });
    await page.goto('/');
    await page
        .getByRole('button', { name: 'Add playlist', exact: true })
        .first()
        .click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: /Xtream credentials/i }).click();
    await dialog.locator('#title').fill('Test Playlist');
    await dialog.locator('#serverUrl').fill('http://10.0.2.2:4395');
    await dialog.locator('#username').fill('demo');
    await dialog.locator('#password').fill('demo');
    await dialog
        .getByRole('button', { name: 'Add playlist', exact: true })
        .click();
    await page.waitForURL(/xtreams.*vod/);
    await expect(page.getByText('Demo Film', { exact: true })).toBeVisible();
});

test('@web Android movies and series survive portrait/landscape rotation', async ({
    page,
}, testInfo) => {
    for (const [section, title] of [
        ['Movies', 'Demo Film'],
        ['Series', 'Demo Dizi'],
    ]) {
        await page.getByRole('link', { name: section, exact: true }).click();
        for (const size of [
            { width: 915, height: 412 },
            { width: 390, height: 844 },
            { width: 915, height: 412 },
        ]) {
            await page.setViewportSize(size);
            await expect
                .poll(
                    async () =>
                        (await page
                            .locator('.workspace-content-frame')
                            .boundingBox())!.width
                )
                .toBeGreaterThan(size.width - 100);
            await expect(page.getByText(title, { exact: true })).toBeVisible();
            await page.screenshot({
                path: testInfo.outputPath(`${section}-${size.width}.png`),
            });
        }
    }
});

test('@web Android home provides portrait navigation, search and landscape source cards', async ({
    page,
}, testInfo) => {
    await page.goto('/workspace/dashboard');
    const sources = page.locator('[data-test-id="android-home-sources"]');
    const source = sources.getByRole('link', { name: /Test Playlist/ });
    const add = sources.locator('[data-test-id="android-home-add-source"]');
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(source).toBeHidden();
    await expect(add).toBeVisible();
    await expect(
        sources.locator('[data-test-id="android-home-manage-sources"]')
    ).toBeVisible();
    const nav = page.locator('[data-test-id="android-phone-nav"]');
    await expect(nav.getByRole('link')).toHaveCount(4);
    await expect(
        nav.getByRole('link', { name: 'Home', exact: true })
    ).toHaveAttribute('aria-current', 'page');
    await nav.getByRole('button', { name: 'More', exact: true }).click();
    await expect(
        page.getByRole('menuitem', { name: 'Settings' })
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(
        page.getByText('Continue Watching', { exact: true })
    ).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath('home-portrait.png') });
    const search = sources.getByRole('searchbox');
    await search.fill('Demo Film');
    await search.press('Enter');
    await expect(page).toHaveURL(/xtreams.*search\?q=Demo(?:%20|\+)Film/);
    await expect(page.getByText('Demo Film', { exact: true })).toBeVisible();
    await nav.getByRole('link', { name: 'Home', exact: true }).click();
    await page.setViewportSize({ width: 915, height: 412 });
    await expect(
        nav.getByRole('link', { name: 'Home', exact: true })
    ).toHaveAttribute('aria-current', 'page');
    await expect(nav).toBeVisible();
    await expect(page.locator('app-workspace-shell-rail')).toBeHidden();
    await expect(page.locator('app-workspace-shell-header')).toBeHidden();
    await nav.getByRole('button', { name: 'More', exact: true }).click();
    await expect(
        page.getByRole('menuitem', { name: 'Settings' })
    ).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(source).toBeVisible();
    const sourceBox = (await source.boundingBox())!;
    const addBox = (await add.boundingBox())!;
    expect(Math.abs(addBox.y - sourceBox.y)).toBeLessThan(2);
    expect(addBox.x).toBeGreaterThan(sourceBox.x);
    await page.screenshot({ path: testInfo.outputPath('home-landscape.png') });
    await page.evaluate(() => {
        document.body.classList.remove('light-theme');
        document.body.classList.add('dark-theme');
    });
    await expect(source).toBeVisible();
    await expect(add).toBeVisible();
    await page.screenshot({
        path: testInfo.outputPath('home-landscape-dark.png'),
    });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
        path: testInfo.outputPath('home-portrait-dark.png'),
    });
    await page.setViewportSize({ width: 915, height: 412 });
    await add.click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page
        .getByRole('dialog')
        .getByRole('button', { name: 'Cancel', exact: true })
        .click();
    await source.click();
    await expect(page).toHaveURL(/xtreams.*vod/);
    await expect(page.getByText('Demo Film', { exact: true })).toBeVisible();
});
