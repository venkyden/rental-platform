import { test, expect, type Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const IBAN = 'FR1420041010050500013M02606'; // a published example
const BANK = { iban: IBAN, holder: 'Camille Exemple', name_matches: true, changed_at: null as string | null };

async function open(page: Page, party: 'landlord' | 'tenant', bank: typeof BANK | null) {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: party, available_roles: [party] });
    await page.route('**/api/v1/esign/leases/lease-1/status', (route) => route.fulfill({ json: {
        lease_id: 'lease-1', status: 'signed', your_party: party, you_signed: true, document_present: true, document_source: 'generated', lease_type: 'meuble',
        legality_status: 'VALIDATED', legality_flags: [], legality_notes: [], files: [], reports_missing: [], signed_parties: ['landlord', 'tenant'], fully_signed: true } }));
    const state = {
        your_party: party, bank, can_change: party === 'landlord',
        parts: [
            { part: 'deposit', amount: '540.00', due: null, paid_at: null as string | null, received_at: null },
            { part: 'rent', amount: '580.00', due: '2027-02-01', paid_at: null as string | null, received_at: null },
        ],
    };
    const sent: { url: string; body: unknown }[] = [];
    await page.route(/\/leases\/lease-1\/first-payment/, (route) => {
        const request = route.request();
        if (request.method() !== 'GET') sent.push({ url: request.url().split('first-payment')[1], body: request.postDataJSON() });
        if (request.url().endsWith('/paid')) state.parts[0].paid_at = '2027-01-10T10:00:00+00:00';
        if (request.method() === 'PUT') state.bank = { ...BANK, iban: '2606' };
        return route.fulfill({ json: state });
    });
    await page.goto('/leases/lease-1/sign');
    await expect(page.getByRole('heading', { name: 'Le premier versement' })).toBeVisible({ timeout: 45_000 });
    return sent;
}

test('the student sees what to pay, when and where, then says it is done', async ({ page }) => {
    const sent = await open(page, 'tenant', BANK);
    await expect(page.getByText(/À payer maintenant/)).toBeVisible();
    await expect(page.getByText(/À payer le 1(er)? février 2027/)).toBeVisible();
    await expect(page.getByText('FR14 2004 1010 0505 0001 3M02 606')).toBeVisible();
    await expect(page.getByText(/Roomivo ne détient pas cet argent/)).toBeVisible();
    await expect(page.getByText(/Le nom du titulaire n'est ni/)).toHaveCount(0);
    await page.getByRole('button', { name: "J'ai payé" }).first().click();
    expect(sent).toEqual([]);
    await page.getByRole('button', { name: 'Oui, je confirme' }).click();
    await expect(page.getByText(/Payé, d'après le locataire/)).toBeVisible();
    expect(sent).toEqual([{ url: '/paid', body: { part: 'deposit' } }]);
});

test('the student is warned about another name and a changed account', async ({ page }) => {
    await open(page, 'tenant', { ...BANK, name_matches: false, changed_at: '2027-01-09T10:00:00+00:00' });
    await expect(page.getByText(/Le nom du titulaire n'est ni/)).toBeVisible();
    await expect(page.getByText(/a changé ce compte le 9 janvier 2027/)).toBeVisible();
});

test('without bank details there is nothing to pay yet', async ({ page }) => {
    await open(page, 'tenant', null);
    await expect(page.getByText(/n'a pas encore indiqué ses coordonnées bancaires/)).toBeVisible();
    await expect(page.getByRole('button', { name: "J'ai payé" })).toHaveCount(0);
});

test('the landlord confirms the account with a code, for that account only', async ({ page }) => {
    const sent = await open(page, 'landlord', null);
    await page.getByLabel('Titulaire du compte').fill('Camille Exemple');
    await page.getByLabel('IBAN').fill(IBAN);
    await page.getByRole('button', { name: 'Recevoir un code par e-mail' }).click();
    await page.getByLabel('Code reçu par e-mail').fill('123456');
    await page.getByLabel('IBAN').fill(`${IBAN} `); // a change asks for a new code
    await expect(page.getByLabel('Code reçu par e-mail')).toHaveCount(0);
    await page.getByRole('button', { name: 'Recevoir un code par e-mail' }).click();
    await page.getByLabel('Code reçu par e-mail').fill('654321');
    await page.getByRole('button', { name: 'Confirmer ce compte' }).click();
    await expect(page.getByText('Se termine par 2606')).toBeVisible();
    expect(sent.map((s) => s.url)).toEqual(['/code', '/code', '']);
    await expect(page.getByText(/ne remplace pas la quittance/)).toBeVisible();
});
