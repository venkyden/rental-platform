/**
 * The cookie notice: nothing optional is kept on the device, so it informs and asks nothing.
 */
import { test, expect } from '@playwright/test';

for (const [lang, title, more] of [['en', 'Cookies on Roomivo', 'Read more'], ['fr', 'Les cookies sur Roomivo', 'En savoir plus']] as const) {
    test(`the cookie notice is shown once, leads to the details and can be opened again (${lang})`, async ({ page }) => {
        await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
        await page.goto('/legal/privacy');
        const notice = page.getByRole('region', { name: title });
        await expect(notice).toBeVisible({ timeout: 30_000 });
        await expect(notice.getByRole('button')).toHaveCount(1); // no choice that would change nothing

        await notice.getByRole('link', { name: more }).click();
        await page.waitForURL('**/legal/cookies');
        await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible();
        await expect(page.locator('body')).not.toContainText('{{');

        await notice.getByRole('button', { name: 'OK' }).click();
        await expect(notice).toBeHidden();
        await page.reload();
        await page.waitForTimeout(2000); // it would be back after 1.5 seconds
        await expect(notice).toBeHidden();

        await page.getByRole('contentinfo').getByRole('button', { name: 'Cookies' }).click();
        await expect(notice).toBeVisible();
    });
}

for (const lang of ['en', 'fr']) {
    test(`on a phone the cookie message stays small and its button easy to tap (${lang})`, async ({ page }) => {
        await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
        await page.setViewportSize({ width: 390, height: 664 });
        await page.goto('/');
        const message = page.locator('section[aria-labelledby="cookie-banner-title"]');
        await expect(message).toBeVisible({ timeout: 15_000 });
        for (const [width, limit] of [[390, 70], [320, 90]]) {
            await page.setViewportSize({ width, height: 664 });
            expect((await message.boundingBox())!.height, `${width}px wide`).toBeLessThanOrEqual(limit);
        }
        expect((await message.getByRole('button').boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await expect(message.getByRole('link')).toHaveAttribute('href', '/legal/cookies');
    });
}

for (const lang of ['en', 'fr']) {
    test(`on a computer the cookie message leaves the home search free (${lang})`, async ({ page }) => {
        await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.goto('/');
        const message = page.locator('section[aria-labelledby="cookie-banner-title"]');
        await expect(message).toBeVisible({ timeout: 15_000 });
        for (const width of [1024, 1280, 1920]) {
            await page.setViewportSize({ width, height: 720 });
            const box = (await message.boundingBox())!;
            const search = (await page.getByRole('search').first().boundingBox())!;
            expect(box.x, `${width}px wide`).toBeGreaterThanOrEqual(search.x + search.width);
            expect(width - box.x - box.width, `${width}px wide`).toBeLessThanOrEqual(40);
        }
    });
}
