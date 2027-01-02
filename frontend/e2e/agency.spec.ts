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
    const draft = {
        id: 'annonce-1', landlord_id: 'test-user-id', title: 'Studio près du canal', property_type: 'studio', status: 'inactive', by_agency: true,
        city: 'Nantes', postal_code: '44000', bedrooms: 0, monthly_rent: '540.00', photos: [{ url: '/x.jpg' }], amenities: [], created_at: '2026-12-01T00:00:00',
        room_details: [], custom_amenities: [], public_transport: [], nearby_landmarks: [], views_count: 0,
    };
    await page.route(/\/api\/v1\/properties(\?|$)/, route => route.fulfill({ json: [draft] }));
    await page.route(/\/api\/v1\/properties\/annonce-1$/, route => route.fulfill({ json: draft }));
    await page.route('**/properties/annonce-1/publish', route => route.fulfill({ status: 422, json: { detail: 'agency_not_approved' } }));
    await page.goto('/properties');
    await expect(page.getByRole('heading', { name: 'Studio près du canal' })).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('button', { name: /papiers du bien/ })).toHaveCount(0); // the owner's, not theirs
    await page.getByRole('button', { name: /aperçu et publier/ }).click();
    await page.getByRole('button', { name: /^Publier l.annonce/ }).click({ timeout: 45_000 });
    await expect(page.getByText(/Votre agence doit être validée/)).toBeVisible();
    await expect(page).toHaveURL(/\/verification/);
});

test('students see the agency and its fees; private listings show neither', async ({ page }) => {
    await signIn(page, 'tenant');
    const home = {
        id: 'annonce-1', landlord_id: 'someone-else', title: 'Studio près du canal', property_type: 'studio', status: 'active', description: 'Studio au calme.',
        city: 'Lyon', postal_code: '69003', bedrooms: 0, size_sqm: '20', monthly_rent: '540.00', photos: [], room_details: [], amenities: [], custom_amenities: [],
        public_transport: [], nearby_landmarks: [], views_count: 0, created_at: '2026-12-01T00:00:00', landlord_bio: 'Une agence à Nantes.', landlord_first_name: 'Priya',
        by_agency: true, agency_name: 'AGENCE EXEMPLE', agency_fee: '141.80', agency_inventory_fee: '60.00', charges: '40.00', charges_mode: 'provisions', complement_de_loyer: '25.00', furnished: true,
    };
    let shown: Record<string, unknown> = home;
    await page.route(/\/api\/v1\/applications\/me/, route => route.fulfill({ json: [] }));
    await page.route(/\/api\/v1\/visits\/slots/, route => route.fulfill({ json: [] }));
    await page.route(/\/api\/v1\/properties\/annonce-1$/, route => route.fulfill({ json: shown }));
    await page.goto('/properties/annonce-1');
    const main = page.locator('main').last();
    await expect(main).toContainText("Proposé par l'agence AGENCE EXEMPLE", { timeout: 45_000 });
    // What the arrêté of 10 January 2017 (art. 4) asks of a professional's advert.
    for (const text of [/580\s€\s*par mois/, 'Charges comprises', /Logement meublé\s*Oui/, /Loyer hors charges\s*540\s€/, /Dont complément de loyer\s*25\s€/, /Règlement des charges\s*Provision mensuelle/,
        /Honoraires charge locataire TTC\s*201,80\s€/, /Dont état des lieux\s*60\s€/, 'Lyon 3e']) await expect(main).toContainText(text);

    shown = { ...home, by_agency: false, agency_name: null, agency_fee: null, agency_inventory_fee: null };
    await page.reload();
    await expect(main).toContainText('Studio au calme.', { timeout: 45_000 });
    await expect(main).toContainText(/540\s€/); // an owner's listing is unchanged
    await expect(main).not.toContainText(/Honoraires|agence AGENCE|Règlement des charges|580\s€/);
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
    await page.route(/\/api\/v1\/properties(\/|$)/, route => route.fulfill({ json: { id: 'home-1', photos: [], verification_code: 'CODE-1', expires_at: '2030-01-01T00:00:00' } }));
    const next = () => page.getByRole('button', { name: 'Continuer', exact: true }).click();
    const answer = (question: RegExp, reply: string) => page.getByRole('group', { name: question }).getByRole('button', { name: reply, exact: true }).click();
    const now = page.locator('[aria-current="step"]');
    await page.goto('/properties/new');
    await page.locator('#address-autocomplete-input').fill('12 rue des Essais', { timeout: 45_000 });
    await page.locator('#city-input').fill('Nantes');
    await page.locator('#zip-input').fill('44000');
    await page.getByLabel('Surface habitable').fill('20');
    await answer(/meublé/, 'Oui');
    await next();
    await page.getByLabel('Loyer mensuel').fill('540');
    await answer(/charges sont-elles comprises/, 'Non');
    await page.getByLabel('Zone du logement').selectOption('tendue');
    await page.getByLabel('Visites, dossier et bail (€)').fill('201.81');
    await page.getByLabel("État des lieux d'entrée (€)").fill('60.6');
    await expect(page.getByText(/Au-dessus du plafond légal de 201,80/)).toBeVisible();
    await next();
    await expect(now).toHaveText('Loyer');
    await page.getByLabel('Visites, dossier et bail (€)').fill('201.8');
    await next();
    await expect(page.getByText(/Indiquez comment le locataire règle les charges/)).toBeVisible();
    await page.getByLabel('Règlement des charges par le locataire').selectOption('provisions');
    await next();
    await expect(now).toHaveText('Photos');
});

const LEASE = {
    application_id: 'app-1', lease_id: null, tenant_name: 'Arjun Mehta', tenant_checked: true, landlord_name: 'Priya Sharma',
    home_title: 'Studio près du canal', address: '1 rue de Test, 44000 Nantes', annexes: [], agency_problem: null,
    agency: { name: 'AGENCE EXEMPLE', fee: '201.80', inventory_fee: '60.60' },
    answers: { lease_type: 'meuble', rent: 540, charges: 40, charges_mode: 'provisions', deposit: 1080, surface: 20, rooms: 1, dpe_class: 'D' },
};

test('the lease asks an agency for the owner, their fees and the mandate', async ({ page }) => {
    await signIn(page);
    await page.route('**/api/v1/leases/official/form**', route => route.fulfill({ json: LEASE }));
    let terms: Record<string, unknown> = {};
    await page.route('**/api/v1/leases/official/preview', route => {
        terms = route.request().postDataJSON().terms;
        return route.fulfill({ json: { pdf: Buffer.from('%PDF-1.4').toString('base64'), missing: [] } });
    });
    await page.goto('/applications/app-1/lease');
    await page.getByRole('radio', { name: /^Bail meublé/ }).check({ timeout: 45_000 });
    await expect(page.getByRole('heading', { name: 'Votre agence et ses honoraires' })).toBeVisible({ timeout: 45_000 });
    await expect(page.getByText(/le locataire paie 201,80\s€ .* et 60,60\s€/)).toBeVisible();
    await page.locator('#lease-landlord_kind').selectOption('personne_physique');
    await page.getByLabel('Nom complet du propriétaire').fill('Anil Sharma');
    await page.getByLabel('Adresse du propriétaire').fill('3 quai de Test, 44000 Nantes');
    await page.getByLabel("Adresse de l'agence").fill('2 rue de Test, 44000 Nantes');
    await page.getByLabel(/Le propriétaire paie, pour les visites/).fill('300');
    await page.getByLabel(/Le propriétaire paie, pour l'état des lieux/).fill('60.6');
    await page.getByLabel(/Le propriétaire a donné par écrit/).check();
    await page.getByRole('button', { name: 'Voir un projet' }).click();
    await expect(page.getByRole('link', { name: 'Ouvrir le projet (PDF)' })).toBeVisible();
    expect(terms).toMatchObject({ owner_name: 'Anil Sharma', landlord_address: '3 quai de Test, 44000 Nantes', owner_fee: 300, owner_inventory_fee: 60.6, mandate_held: true });
    expect(terms).not.toHaveProperty('by_agency');
});

test('an agency still waiting for approval is told why it cannot write the lease', async ({ page }) => {
    await signIn(page);
    const why = 'Votre agence doit être validée avant de préparer un bail.';
    await page.route('**/api/v1/leases/official/form**', route => route.fulfill({ json: { ...LEASE, agency: null, agency_problem: why } }));
    await page.goto('/applications/app-1/lease');
    await expect(page.getByText(why)).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('button', { name: 'Créer le bail' })).toHaveCount(0);
});

test('an agency confirms the owner’s mandate before signing', async ({ page }) => {
    await signIn(page);
    await page.route('**/api/v1/leases/lease-1', route => route.fulfill({ json: { id: 'lease-1', status: 'awaiting_signatures' } }));
    await page.route('**/api/v1/esign/leases/lease-1/status', route => route.fulfill({ json: {
        lease_id: 'lease-1', status: 'awaiting_signatures', your_party: 'landlord', for_owner: true, you_signed: false, document_present: true,
        document_source: 'generated', legality_status: 'OFFICIAL_MODEL', legality_flags: [], legality_notes: [], signed_parties: [], fully_signed: false,
    } }));
    await page.route('**/api/v1/leases/lease-1/download', route => route.fulfill({ body: '%PDF-1.4', contentType: 'application/pdf' }));
    let sent: Record<string, unknown> | null = null;
    await page.route('**/api/v1/esign/leases/lease-1/sign', route => { sent = route.request().postDataJSON(); return route.fulfill({ json: {} }); });
    await page.goto('/leases/lease-1/sign');
    const mandate = page.getByLabel(/Je signe au nom du propriétaire/);
    await expect(mandate).toBeVisible({ timeout: 45_000 });
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: /Lire le bail|Ouvrir le bail|Télécharger le bail/ }).click();
    await download;
    await page.getByPlaceholder(/Nom/).fill('Priya Sharma');
    await page.locator('input[type="checkbox"]').first().check();
    await page.getByPlaceholder('123456').fill('123456');
    const sign = page.getByRole('button', { name: 'Signer le bail' });
    await sign.click();
    await expect(page.getByText('Confirmez que le propriétaire vous a donné le mandat de signer par écrit')).toBeVisible();
    expect(sent).toBeNull();
    await mandate.check();
    await sign.click();
    await expect.poll(() => sent).toMatchObject({ mandate: true, consent: true });
});

test('an agency adds homes from a file, and sees which lines to correct', async ({ page }) => {
    await signIn(page);
    await page.route(/\/api\/v1\/properties(\?|$)/, route => route.fulfill({ json: [] }));
    await page.route('**/api/v1/agencies/homes/model', route => route.fulfill({ body: 'titre;ville', contentType: 'text/csv' }));
    let tries = 0;
    await page.route('**/api/v1/agencies/homes', route => (tries++ === 0
        ? route.fulfill({ status: 422, json: { detail: { code: 'lines', problems: [{ line: 3, column: 'ville', problem: 'missing' }] } } })
        : route.fulfill({ json: { added: 2, updated: 3 } })));
    await page.goto('/properties');
    await page.getByRole('link', { name: 'Ajouter ou modifier des logements avec un fichier' }).click({ timeout: 45_000 });
    await expect(page.getByRole('heading', { name: 'Ajouter ou modifier plusieurs logements' })).toBeVisible({ timeout: 45_000 });
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Télécharger le modèle' }).click();
    expect((await download).suggestedFilename()).toBe('roomivo-logements.csv');

    const send = page.getByRole('button', { name: 'Envoyer le fichier' });
    await expect(send).toBeDisabled();
    const file = { name: 'logements.csv', mimeType: 'text/csv', buffer: Buffer.from('titre;ville') };
    await page.getByLabel('Choisir un fichier CSV').setInputFiles(file);
    await send.click();
    await expect(page.getByText(/Ligne 3, ville\s: à remplir/)).toBeVisible();
    await page.getByLabel('Choisir un fichier CSV').setInputFiles(file);
    await expect(page.getByText(/Ligne 3/)).toHaveCount(0);
    await send.click();
    await expect(page.getByText(/Logements ajoutés en brouillon\s: 2/)).toBeVisible();
    await expect(page.getByText(/Logements mis à jour\s: 3/)).toBeVisible();
});
