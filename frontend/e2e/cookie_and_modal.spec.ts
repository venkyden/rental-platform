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
