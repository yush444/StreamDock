import { expect, test } from './fixtures';

test.use({ serviceWorkers: 'block' });

test('@web approved brand artwork and local typography work in both themes', async ({
    page,
}, testInfo) => {
    const remoteFonts: string[] = [];
    page.on('request', (request) => {
        if (/fonts\.(googleapis|gstatic)\.com/.test(request.url()))
            remoteFonts.push(request.url());
    });
    await page.goto('/workspace/settings/about');
    const wordmark = page.locator('.settings-hero .streamdock-wordmark');
    await expect(wordmark).toBeVisible();
    await expect
        .poll(() =>
            wordmark.evaluate((image: HTMLImageElement) => image.naturalWidth)
        )
        .toBeGreaterThan(0);
    const fonts = await page.evaluate(async () => {
        await document.fonts.load('400 16px Inter', 'İıŞşĞğÇçÖöÜü');
        await document.fonts.load('700 20px Poppins', 'StreamDock');
        return {
            ui: document.fonts.check('400 16px Inter', 'İıŞşĞğÇçÖöÜü'),
            headings: document.fonts.check('700 20px Poppins'),
        };
    });
    expect(fonts).toEqual({ ui: true, headings: true });
    for (const dark of [false, true]) {
        await page.evaluate((dark) => {
            document.body.classList.toggle('dark-theme', dark);
            document.body.classList.toggle('light-theme', !dark);
        }, dark);
        await expect(wordmark).toHaveCSS('background-color', 'rgb(18, 18, 18)');
        await expect(page.locator('#about h2')).toHaveCSS('font-weight', '700');
        await expect(page.locator('#about h2')).toHaveCSS(
            'font-family',
            /Poppins/
        );
        for (const width of [390, 915]) {
            await page.setViewportSize({
                width,
                height: width === 390 ? 844 : 412,
            });
            const closeNavigation = page.locator(
                '[data-test-id="context-drawer-close"]'
            );
            // This test inspects the content, independently of the responsive
            // navigation animation which can close itself during rotation.
            if (await closeNavigation.count()) {
                await closeNavigation.dispatchEvent('click');
                await expect(closeNavigation).not.toBeVisible();
            }
            await expect(wordmark).toBeVisible();
            await page.screenshot({
                path: testInfo.outputPath(
                    `brand-about-${dark ? 'dark' : 'light'}-${width}.png`
                ),
            });
        }
    }
    for (const size of [32, 64, 128]) {
        const response = await page.request.get(
            `/assets/icons/icon-${size}.png`
        );
        expect(response.ok()).toBeTruthy();
        await page.evaluate((size) => {
            const image = document.createElement('img');
            image.src = `assets/icons/icon-${size}.png`;
            image.width = image.height = size;
            image.dataset['brandPreview'] = String(size);
            document.querySelector('.settings-hero__text')!.append(image);
        }, size);
        await expect
            .poll(() =>
                page
                    .locator(`[data-brand-preview="${size}"]`)
                    .evaluate((image: HTMLImageElement) => image.naturalWidth)
            )
            .toBe(size);
    }
    await page.screenshot({
        path: testInfo.outputPath('brand-icon-sizes.png'),
    });
    expect(remoteFonts).toEqual([]);
});
