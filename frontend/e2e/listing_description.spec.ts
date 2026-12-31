import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const HOME = {
    id: 'brouillon-1', landlord_id: 'test-user-id', title: 'Studio près du canal', property_type: 'studio', status: 'draft',
    description: '### English\nMy own words.\n\n### Français\nMes propres mots.',
    address_line1: '12 rue des Essais', city: 'Nantes', postal_code: '44000', country: 'France',
    bedrooms: 0, bathrooms: '1', size_sqm: '21.50', monthly_rent: '540.00', furnished: false, photos: [], room_details: [],
    amenities: [], custom_amenities: [], public_transport: [], nearby_landmarks: [],
};

async function open(page: Page, answer: { status?: number; json: unknown }) {
    const asked: Record<string, unknown>[] = [];
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], bio: 'Une présentation.' });
    await page.route(/\/api\/v1\/properties\/brouillon-1$/, route => route.fulfill({ json: HOME }));
    await page.route('**/properties/generate-description', route => {
        asked.push(route.request().postDataJSON());
        return route.fulfill(answer);
    });
    await page.goto('/properties/brouillon-1/edit');
    await page.getByRole('button', { name: 'Description', exact: true }).click({ timeout: 45_000 });
    await expect(page.locator('textarea')).toHaveValue('Mes propres mots.');
    return asked;
}

const ask = (page: Page) => page.getByRole('button', { name: "Rédiger un début avec l'IA" }).click();

test("the landlord's text is replaced only when they agree", async ({ page }) => {
    const asked = await open(page, { json: { description: 'Studio non meublé à Nantes.' } });
    page.once('dialog', dialog => dialog.dismiss());
    await ask(page);
    await expect(page.locator('textarea')).toHaveValue('Mes propres mots.');
    expect(asked).toHaveLength(0);

    page.once('dialog', dialog => dialog.accept());
    await ask(page);
    await expect(page.locator('textarea')).toHaveValue('Studio non meublé à Nantes.');
    // The text is public: neither the street nor the rent is sent.
    expect(JSON.stringify(asked[0])).not.toMatch(/Essais|44000|540/);
    expect(asked[0]).toMatchObject({ city: 'Nantes', size_sqm: 21.5, language: 'fr' });
});

test('a failure leaves the text alone', async ({ page }) => {
    await open(page, { status: 500, json: { detail: 'down' } });
    page.once('dialog', dialog => dialog.accept());
    await ask(page);
    await expect(page.getByText(/Réessayez dans un instant|n'a pas changé/).first()).toBeVisible();
    await expect(page.locator('textarea')).toHaveValue('Mes propres mots.');
});

test('the shortest stay is set on the edit page', async ({ page }) => {
    await open(page, { json: {} });
    let sent: Record<string, unknown> = {};
    await page.route(/\/api\/v1\/properties\/brouillon-1$/, route => {
        if (route.request().method() === 'PUT') sent = route.request().postDataJSON();
        return route.fulfill({ json: HOME });
    });
    await page.getByRole('button', { name: 'Loyer', exact: true }).click();
    await page.getByLabel('Durée de location minimale').fill('9');
    await page.getByRole('button', { name: 'Récapitulatif', exact: true }).click();
    await page.getByText(/^Je déclare que les informations/).click();
    await page.getByRole('button', { name: /^Enregistrer/ }).click();
    await expect.poll(() => sent.lease_duration_months).toBe(9);
});
