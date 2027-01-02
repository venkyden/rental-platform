import { test, expect, type Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const PASSAGE = { code: 'art4_recours', note: 'Le locataire ne pourrait plus mettre en cause le bailleur', passage: 'le locataire renonce a tout recours contre le bailleur' };

async function open(page: Page, party: 'landlord' | 'tenant', leaseType = 'meuble') {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: party, available_roles: [party] });
    let review: string | null = null;
    await page.route('**/api/v1/esign/leases/lease-1/status', (route) => route.fulfill({ json: {
        lease_id: 'lease-1', status: 'awaiting_signatures', your_party: party, you_signed: false, document_present: true, document_source: 'uploaded', lease_type: leaseType,
        legality_status: 'ATTACHED_NOT_LEGALITY_VERIFIED', legality_flags: ['LU2_art4_recours'], legality_notes: ['note'],
        blocked: [PASSAGE], review, files: [], reports_missing: [], signed_parties: [], fully_signed: false } }));
    await page.route('**/api/v1/esign/leases/lease-1/reading-error', (route) => { review = 'asked'; return route.fulfill({ json: { review } }); });
    await page.goto('/leases/lease-1/sign');
    await expect(page.getByText('Ce bail ne peut pas être signé sur Roomivo sous cette forme')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(PASSAGE.passage)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Signer le bail' })).toHaveCount(0);
}

test('the landlord replaces the file or reports a mistake', async ({ page }) => {
    await open(page, 'landlord');
    await expect(page.locator('input[name="corrected-lease"]')).toHaveCount(1);
    await page.getByRole('button', { name: 'Signaler une erreur' }).click();
    await expect(page.getByText(/Une personne relit le passage/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Signaler une erreur' })).toHaveCount(0);
});

test('the landlord sees the real risk and redoes the lease with the official model', async ({ page }) => {
    await open(page, 'landlord');
    await expect(page.getByText(/Même signées, elles n'ont aucun effet/)).toBeVisible();
    await expect(page.getByRole('link', { name: /service-public/ })).toBeVisible();
    await expect(page.getByText(/amende de|€/)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Refaire le bail avec le modèle officiel' })).toHaveAttribute('href', '/leases/lease-1/edit');
});

test('a mobility lease has no official model to start from', async ({ page }) => {
    await open(page, 'landlord', 'mobilite');
    await expect(page.getByRole('link', { name: 'Refaire le bail avec le modèle officiel' })).toHaveCount(0);
});

test('the tenant sees why and is asked nothing', async ({ page }) => {
    await open(page, 'tenant');
    await expect(page.locator('input[name="corrected-lease"]')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Signaler une erreur' })).toHaveCount(0);
});

test('an admin says only whether the sentence imposes the clause or rules it out', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: 'admin', available_roles: ['admin'], email: 'admin@example.test' });
    let sent: unknown;
    await page.route(/\/api\/v1\/admin\//, (route) => {
        if (route.request().method() === 'POST') { sent = route.request().postDataJSON(); return route.fulfill({ json: {} }); }
        if (route.request().url().endsWith('/access')) return route.fulfill({ json: { open: true } });
        return route.fulfill({ json: sent ? [] : [{ lease_id: 'lease-1', document_hash: 'abc', passages: [PASSAGE] }] });
    });
    await page.goto('/admin/lease-reviews');
    await page.getByRole('button', { name: /ne l'impose pas/ }).click({ timeout: 45_000 });
    await expect(page.getByText('Aucun passage à relire.')).toBeVisible();
    expect(sent).toEqual({ misread: true, document_hash: 'abc' });
});
