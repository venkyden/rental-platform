import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const AGENCY = {
    siren: '123456782', name: 'AGENCE EXEMPLE', card_number: 'CPI 4401 2026 000 000 001', card_issuer: 'CCI Nantes St-Nazaire',
    card_expires_on: '2028-05-31', guarantor: 'Garant Exemple, Paris', status: 'pending', decision_reason: null,
};

async function signIn(page: Page, role = 'property_manager') {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role, available_roles: [role], bio: 'Une agence à Nantes.' });
}

test('an agency sends its card for review instead of an owner’s tax notice', async ({ page }) => {
    await signIn(page);
    let saved: Record<string, unknown> | null = null;
    await page.route(/\/verification\/status/, route => route.fulfill({ json: { identity_verified: true } }));
    await page.route('**/api/v1/agencies/mine', route => {
        if (route.request().method() === 'PUT') {
            const sent = route.request().postDataJSON();
            if (sent.siren === '000000000') return route.fulfill({ status: 422, json: { detail: 'agency_company_unknown' } });
            saved = sent;
        }
        return route.fulfill({ json: saved ? { ...AGENCY, ...saved } : null });
    });
    await page.goto('/verification');

    await expect(page.getByLabel('Numéro SIREN (9 chiffres)')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(/taxe foncière/i)).toHaveCount(0);
    await page.getByLabel('Numéro SIREN (9 chiffres)').fill('000000000');
    await page.getByLabel(/Numéro de carte/).fill(AGENCY.card_number);
    await page.getByLabel(/CCI qui a délivré/).fill(AGENCY.card_issuer);
    await page.getByLabel(/Carte valable/).fill(AGENCY.card_expires_on);
    await page.getByLabel(/Garant financier/).fill(AGENCY.guarantor);
    await page.getByRole('button', { name: 'Envoyer pour contrôle' }).click();
    await expect(page.getByText(/introuvable dans le registre national/)).toBeVisible();

    await page.getByLabel('Numéro SIREN (9 chiffres)').fill(AGENCY.siren);
    await page.getByRole('button', { name: 'Envoyer pour contrôle' }).click();
    await expect(page.getByText(/Nous vous enverrons la décision par e-mail/)).toBeVisible();
    await expect(page.getByRole('button', { name: /^Commencer/ })).toHaveCount(0); // nothing left for them to do
    expect(saved).toMatchObject({ siren: AGENCY.siren, card_expires_on: AGENCY.card_expires_on });
});

test('an agency reaches its listings, and is told why one cannot go online', async ({ page }) => {
    await signIn(page);
    await page.route(/\/api\/v1\/properties(\?|$)/, route => route.fulfill({ json: [{
        id: 'annonce-1', landlord_id: 'test-user-id', title: 'Studio près du canal', property_type: 'studio', status: 'draft', by_agency: true,
        city: 'Nantes', postal_code: '44000', bedrooms: 0, monthly_rent: '540.00', photos: [{ url: '/x.jpg' }], amenities: [], created_at: '2026-12-01T00:00:00',
    }] }));
    await page.route('**/properties/annonce-1/publish', route => route.fulfill({ status: 422, json: { detail: 'agency_not_approved' } }));
    await page.goto('/properties');
    await expect(page.getByRole('heading', { name: 'Studio près du canal' })).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('button', { name: /papiers du bien/ })).toHaveCount(0); // the owner's, not theirs
    await page.getByRole('button', { name: /Publier l.annonce/ }).first().click();
    await expect(page.getByText(/Votre agence doit être validée/)).toBeVisible();
    await expect(page).toHaveURL(/\/verification/);
});

test('students see the agency and its fees; private listings show neither', async ({ page }) => {
    await signIn(page, 'tenant');
    const home = {
        id: 'annonce-1', landlord_id: 'someone-else', title: 'Studio près du canal', property_type: 'studio', status: 'active', description: 'Studio au calme.',
        city: 'Nantes', postal_code: '44000', bedrooms: 0, size_sqm: '20', monthly_rent: '540.00', photos: [], room_details: [], amenities: [], custom_amenities: [],
        public_transport: [], nearby_landmarks: [], views_count: 0, created_at: '2026-12-01T00:00:00', landlord_bio: 'Une agence à Nantes.', landlord_first_name: 'Priya',
        by_agency: true, agency_name: 'AGENCE EXEMPLE', agency_fee: '201.80', agency_inventory_fee: '0.00',
    };
    let shown: Record<string, unknown> = home;
    await page.route(/\/api\/v1\/applications\/me/, route => route.fulfill({ json: [] }));
    await page.route(/\/api\/v1\/visits\/slots/, route => route.fulfill({ json: [] }));
    await page.route(/\/api\/v1\/properties\/annonce-1$/, route => route.fulfill({ json: shown }));
    await page.goto('/properties/annonce-1');
    const main = page.locator('main').last();
    await expect(main).toContainText("Proposé par l'agence AGENCE EXEMPLE", { timeout: 45_000 });
    for (const text of ["Honoraires d'agence", '201,80 €', "Honoraires d'état des lieux", '0 €']) await expect(main).toContainText(text);

    shown = { ...home, by_agency: false, agency_name: null, agency_fee: null, agency_inventory_fee: null };
    await page.reload();
    await expect(main).toContainText('Studio au calme.', { timeout: 45_000 });
    await expect(main).not.toContainText(/Honoraires|agence AGENCE/);
});

test('an admin approves an agency, and must give a reason to refuse', async ({ page }) => {
    await signIn(page, 'admin');
    let agency = { ...AGENCY, id: 'a1', run_by_user: false, contact_name: 'Priya Sharma', contact_email: 'priya@example.com', contact_identity_checked: true };
    await page.route('**/api/v1/agencies/admin', route => route.fulfill({ json: [agency] }));
    await page.route('**/api/v1/agencies/admin/a1/decision', route => {
        agency = { ...agency, status: route.request().postDataJSON().decision };
        return route.fulfill({ json: { id: 'a1', status: agency.status } });
    });
    await page.goto('/admin/agencies');
    await expect(page.getByRole('heading', { name: 'AGENCE EXEMPLE' })).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('button', { name: 'Refuser' })).toBeDisabled();
    await page.getByRole('button', { name: 'Valider' }).click();
    await expect(page.getByRole('button', { name: /Retirer la validation/ })).toBeDisabled();
    await page.getByLabel(/En cas de refus/).fill("La carte n'apparaît plus dans le registre public.");
    await page.getByRole('button', { name: /Retirer la validation/ }).click();
    await expect(page.getByText('Non validée')).toBeVisible();
});

test('the new listing form will not go past prices without legal fees', async ({ page }) => {
    await signIn(page);
    await page.route('**/location/enrich', route => route.fulfill({ json: { latitude: 47.21, longitude: -1.55, places_available: true, public_transport: [], nearby_landmarks: [] } }));
    await page.route(/photon\.komoot\.io/, route => route.fulfill({ json: { features: [] } }));
    const next = () => page.getByRole('button', { name: 'Continuer', exact: true }).click();
    await page.goto('/properties/new');
    await page.getByPlaceholder(/Titre de l.annonce/).fill('Studio près du canal', { timeout: 45_000 });
    await next();
    await page.locator('#address-autocomplete-input').fill('12 rue des Essais');
    await page.locator('#city-input').fill('Nantes');
    await page.locator('#zip-input').fill('44000');
    await next();
    await page.getByLabel('Surface habitable (m²)').fill('20');
    await page.getByRole('button', { name: 'Classe C', exact: true }).click();
    await page.getByLabel(/Valeur DPE/).fill('150');
    await page.getByLabel(/Valeur GES/).fill('25');
    await next();
    await next();
    await page.getByLabel('Loyer de base mensuel').fill('540');
    await page.getByLabel('Zone du logement').selectOption('tendue');
    await page.getByLabel('Visites, dossier et bail (€)').fill('201.81');
    await page.getByLabel("État des lieux d'entrée (€)").fill('60.6');
    await expect(page.getByText(/Au-dessus du plafond légal de 201,80/)).toBeVisible();
    await next();
    await expect(page.getByText(/Étape 5 sur 8/)).toBeVisible();
    await page.getByLabel('Visites, dossier et bail (€)').fill('201.8');
    await next();
    await expect(page.getByText(/Étape 6 sur 8/)).toBeVisible();
});
