import { test, expect, type Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const PASSAGE = { code: 'art4_renonciation', note: 'art. 4 l) — renonciation du locataire à ses droits interdite', passage: 'le locataire renonce a tout recours' };

async function open(page: Page, party: 'landlord' | 'tenant') {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: party, available_roles: [party] });
    let review: string | null = null;
    await page.route('**/api/v1/esign/leases/lease-1/status', (route) => route.fulfill({ json: {
        lease_id: 'lease-1', status: 'awaiting_signatures', your_party: party, you_signed: false, document_present: true, document_source: 'uploaded',
        legality_status: 'ATTACHED_NOT_LEGALITY_VERIFIED', legality_flags: ['LU2_art4_renonciation'], legality_notes: ['note'],
        blocked: [PASSAGE], review, files: [], reports_missing: [], signed_parties: [], fully_signed: false } }));
    await page.route('**/api/v1/esign/leases/lease-1/reading-error', (route) => { review = 'asked'; return route.fulfill({ json: { review } }); });
    await page.goto('/leases/lease-1/sign');
    await expect(page.getByText('Ce bail ne peut pas être signé sur Roomivo sous cette forme')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(PASSAGE.passage)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Signer le bail' })).toHaveCount(0);
}

test('the landlord replaces the file or reports a reading error', async ({ page }) => {
    await open(page, 'landlord');
    await expect(page.locator('input[name="corrected-lease"]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Signaler une erreur de lecture' }).click();
    await expect(page.getByText(/Une personne vérifie la lecture du passage/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Signaler une erreur de lecture' })).toHaveCount(0);
});

test('the tenant sees why and is asked nothing', async ({ page }) => {
    await open(page, 'tenant');
    await expect(page.locator('input[name="corrected-lease"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Signaler une erreur de lecture' })).toHaveCount(0);
});

test('an admin says only whether the passage was read correctly', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: 'admin', available_roles: ['admin'], email: 'admin@example.test' });
    let sent: unknown;
    await page.route(/\/api\/v1\/admin\//, (route) => {
        if (route.request().method() === 'POST') { sent = route.request().postDataJSON(); return route.fulfill({ json: {} }); }
        if (route.request().url().endsWith('/access')) return route.fulfill({ json: { open: true } });
        return route.fulfill({ json: sent ? [] : [{ lease_id: 'lease-1', document_hash: 'abc', passages: [PASSAGE] }] });
    });
    await page.goto('/admin/lease-reviews');
    await page.getByRole('button', { name: /Mal lu/ }).click({ timeout: 45_000 });
    await expect(page.getByText('Aucun passage à relire.')).toBeVisible();
    expect(sent).toEqual({ misread: true, document_hash: 'abc' });
});
