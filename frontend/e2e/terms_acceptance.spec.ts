/**
 * Accepting the terms: kept at sign-up, and asked once to anyone whose answer isn't on file.
 */
import { test, expect, type Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';
import { TERMS_VERSION } from '../lib/terms';

const TEXT = {
    en: { title: 'Before you continue', accept: 'Accept and continue', required: 'Tick the box to continue.', failed: 'We could not save your answer.' },
    fr: { title: 'Avant de continuer', accept: 'Accepter et continuer', required: 'Cochez la case pour continuer.', failed: "Votre réponse n'a pas pu être enregistrée." },
};

async function signedInWithoutAnswer(page: Page, lang: 'en' | 'fr' = 'en') {
    await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
    await mockAuthSession(page, { terms_accepted: false });
}

for (const lang of ['en', 'fr'] as const) {
    test(`someone who never accepted is asked once (${lang})`, async ({ page }) => {
        const text = TEXT[lang];
        await signedInWithoutAnswer(page, lang);
        const sent: unknown[] = [];
        await page.route('**/auth/me/terms', async (route) => {
            sent.push(route.request().postDataJSON());
            await mockAuthSession(page, { terms_accepted: true });
            await route.fulfill({ status: 200, json: {} });
        });
        await page.goto('/settings/account');
        const question = page.getByRole('dialog', { name: text.title });
        await expect(question).toBeVisible({ timeout: 30_000 });
        await expect(question.locator('a[href="/legal/terms"]')).toHaveAttribute('target', '_blank');

        await page.keyboard.press('Escape');
        await page.keyboard.press('Escape');
        await expect(question).toBeVisible();
        await question.getByRole('button', { name: text.accept }).click();
        await expect(question.getByText(text.required)).toBeVisible();
        expect(sent).toEqual([]);

        await question.getByRole('checkbox').check();
        await question.getByRole('button', { name: text.accept }).click();
        await expect(question).toHaveCount(0);
        expect(sent).toEqual([{ version: TERMS_VERSION, adult: true }]);
    });
}

test('an answer that could not be saved is not taken as given', async ({ page }) => {
    await signedInWithoutAnswer(page);
    await page.route('**/auth/me/terms', route => route.fulfill({ status: 409, json: { detail: 'The terms have changed.' } }));
    await page.goto('/settings/account');
    const question = page.getByRole('dialog', { name: TEXT.en.title });
    await question.getByRole('checkbox').check({ timeout: 30_000 });
    await question.getByRole('button', { name: TEXT.en.accept }).click();
    await expect(question.getByText(TEXT.en.failed)).toBeVisible();
});

test('the terms and the data page stay open without accepting, and the question fits a small phone', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await signedInWithoutAnswer(page, 'fr');
    await page.goto('/settings/account');
    const question = page.getByRole('dialog', { name: TEXT.fr.title });
    await expect(question).toBeVisible({ timeout: 30_000 });
    const box = (await question.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(320);
    expect(await question.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await question.locator('a[href="/settings/privacy"]').click();
    await page.waitForURL('**/settings/privacy');
    await expect(question).toHaveCount(0);
    await page.goto('/legal/terms');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(1500); // the session is read again after a reload
    await expect(question).toHaveCount(0);
});

test('someone who accepted is never asked', async ({ page }) => {
    await mockAuthSession(page, { terms_accepted: true });
    await page.goto('/settings/account');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 30_000 });
    await page.waitForResponse('**/auth/me', { timeout: 3000 }).catch(() => {}); // or already answered
    await expect(page.locator('#terms-gate-title')).toHaveCount(0);
});
