import { test, expect } from '@playwright/test';
import { translations } from '../lib/i18n';

for (const lang of ['en', 'fr'] as const) {
    for (const side of ['tenant', 'landlord'] as const) {
        test(`the ${side} guide is written in the reader's language (${lang})`, async ({ page }) => {
            await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
            await page.goto(`/guide/${side}`);
            const titles = Object.values(translations[lang].guide[side].steps).map((step) => step.title);
            await expect(page.locator('main h2')).toHaveText(titles, { timeout: 30_000 });
        });
    }
}
