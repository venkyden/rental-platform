import { readFileSync } from 'node:fs';
import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

async function open(page: Page, language: 'fr' | 'en', { consented = true, deleteStatus = 200 } = {}) {
    const calls: string[] = [];
    let given = consented;
    await page.addInitScript(l => localStorage.setItem('app-language', l), language);
    await mockAuthSession(page);
    await page.route(/\/verification\/biometric-consent$/, r => {
        if (r.request().method() === 'DELETE') { calls.push('withdraw'); given = false; }
        return r.fulfill({ json: { consented: given } });
    });
    await page.route(/\/gdpr\/delete$/, r => { calls.push('delete'); return r.fulfill({ status: deleteStatus, json: {} }); });
    await page.goto('/settings/privacy');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 45_000 });
    return calls;
}

test('downloads a copy of my data', async ({ page }) => {
    await open(page, 'fr');
    await page.route(/\/gdpr\/export$/, r => r.fulfill({ json: { user: { full_name: 'Priya Sharma' } } }));
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger mes données' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('mes-donnees-roomivo.json');
    expect(JSON.parse(readFileSync(await file.path(), 'utf8')).user.full_name).toBe('Priya Sharma');
});

test('says when the copy could not be made', async ({ page }) => {
    await open(page, 'fr');
    await page.route(/\/gdpr\/export$/, r => r.fulfill({ status: 500, json: {} }));
    await page.getByRole('button', { name: 'Télécharger mes données' }).click();
    await expect(page.getByText('Un problème est survenu de notre côté')).toBeVisible();
    await expect(page.getByText('Votre fichier est téléchargé.')).toHaveCount(0);
});

test('withdraws the consent to the face check', async ({ page }) => {
    const calls = await open(page, 'fr');
    const card = page.getByRole('region', { name: 'Votre accord pour la comparaison du visage' });
    await card.getByRole('button', { name: 'Retirer mon accord' }).click();
    await expect(card).toContainText('Aucun accord en cours');
    await expect(card.getByRole('button')).toHaveCount(0);
    expect(calls).toEqual(['withdraw']);
});

for (const [language, word, title, remove] of [['fr', 'SUPPRIMER', 'Supprimer le compte ?', 'Supprimer'], ['en', 'DELETE', 'Delete Account?', 'Delete']] as const) {
    test(`deletes the account once ${word} is typed`, async ({ page }) => {
        const calls = await open(page, language, { deleteStatus: 500 });
        await page.getByRole('button', { name: remove, exact: true }).click();
        await expect(page.getByRole('heading', { name: title })).toBeVisible();
        const confirm = page.getByRole('button', { name: remove, exact: true }).last();
        await expect(confirm).toBeDisabled();
        await page.getByPlaceholder(word, { exact: true }).fill(`${word.toLowerCase()} `);
        await confirm.click();
        await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
        expect(calls).toEqual(['delete']);
        // It failed: say so, not that a sign-in went wrong, and stay signed in.
        await expect(page.getByText(/on our side|de notre côté/)).toBeVisible();
        await expect(page).toHaveURL(/settings\/privacy/);
    });
}
