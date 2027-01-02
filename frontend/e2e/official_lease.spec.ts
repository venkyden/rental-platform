import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

/** The landlord's form for the official lease: what it asks, sends, and says when something is wrong. */

const json = (body: unknown, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const PDF = { name: 'dpe.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4 test') };

const START = {
    application_id: 'app-1', lease_id: null, tenant_name: 'Arjun Mehta', tenant_checked: true, landlord_name: 'Priya Sharma',
    home_title: 'Studio Bouffay', address: '1 rue de Test, 44000 Nantes', annexes: [],
    answers: { lease_type: 'meuble', rent: 540, charges: 40, charges_mode: 'provisions', deposit: 1080, surface: 21, rooms: 1, dpe_class: 'D' },
};

const type = (page: Page, name: RegExp) => page.getByRole('radio', { name });

async function open(page: Page, start: Record<string, unknown> = {}, path = '/applications/app-1/lease') {
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], full_name: 'Priya Sharma' });
    await page.route('**/api/v1/leases/official/form**', (route) => route.fulfill(json({ ...START, ...start })));
    await page.goto(path);
    if (!start.lease_id) await type(page, /^(Furnished lease|Bail meublé)/).check({ timeout: 15_000 });
    await expect(page.locator('#lease-rent')).toBeVisible({ timeout: 15_000 });
}

test('starts from the listing and asks only what applies', async ({ page }) => {
    await open(page);
    await expect(page.getByText('Arjun Mehta')).toBeVisible();
    await expect(page.locator('#lease-rent')).toHaveValue('540');
    await expect(page.locator('#lease-heating_split')).toHaveCount(0);
    for (const id of ['owner_name', 'agency_address', 'owner_fee', 'mandate_held']) await expect(page.locator(`#lease-${id}`)).toHaveCount(0);
    await page.locator('#lease-heating').selectOption('collectif');
    await expect(page.locator('#lease-heating_split')).toBeVisible();

    // The deposit follows the legal limit of the type and the rent.
    await type(page, /^(Unfurnished lease|Bail non meublé)/).check();
    await expect(page.locator('#lease-deposit')).toHaveValue('540');
    await page.locator('#lease-rent').fill('600');
    await expect(page.locator('#lease-deposit')).toHaveValue('600');
    await expect(page.getByRole('group', { name: /Furniture|Le mobilier/ })).toHaveCount(0);

    // A refresh loses nothing.
    await page.reload();
    await expect(page.locator('#lease-rent')).toHaveValue('600');
});

test('the kind of landlord is never assumed, and comes from the listing when known', async ({ page }) => {
    await open(page);
    await expect(page.locator('#lease-landlord_kind')).toHaveValue('');
    await expect(page.locator('#lease-company_name')).toHaveCount(0);
    await open(page, { application_id: 'app-2', answers: { ...START.answers, landlord_kind: 'sci_familiale', company_name: 'SCI des Essais' } }, '/applications/app-2/lease');
    await expect(page.locator('#lease-landlord_kind')).toHaveValue('sci_familiale');
    await expect(page.locator('#lease-company_name')).toHaveValue('SCI des Essais');
});

test('a draft says what is missing', async ({ page }) => {
    await open(page);
    let sent: any;
    await page.route('**/api/v1/leases/official/preview', (route) => {
        sent = route.request().postDataJSON();
        return route.fulfill(json({ pdf: Buffer.from('%PDF-1.4').toString('base64'), missing: ['Choisissez une classe énergie.'], reports_missing: ['État des risques (ERP)'] }));
    });
    await page.locator('input[name="annex-dpe"]').setInputFiles(PDF);
    await page.getByRole('button', { name: /See a draft|Voir un projet/ }).click();
    await expect(page.getByText('Choisissez une classe énergie.')).toBeVisible();
    await expect(page.getByText(/(To add when you have them|À ajouter dès que vous les avez).+risques/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Open the draft|Ouvrir le projet/ })).toHaveAttribute('href', /^blob:/);
    expect(sent.annexes).toEqual(['dpe']);
    expect(sent.terms.lease_type).toBe('meuble');
    // Empty answers and questions that don't apply stay out.
    expect(sent.terms).not.toHaveProperty('heating_split');
    expect(sent.terms).not.toHaveProperty('previous_rent');
});

test('wrong answers are named next to the button and marked', async ({ page }) => {
    await open(page);
    await page.route('**/api/v1/leases/official/preview', (route) =>
        route.fulfill(json({ detail: { fields: ['fiscal_id'], reasons: ['Chauffage collectif : indiquez la répartition.'] } }, 422)));
    await page.getByRole('button', { name: /See a draft|Voir un projet/ }).click();
    const alert = page.getByRole('alert').filter({ hasText: 'Chauffage collectif' });
    await expect(alert).toContainText(/Tax number|Identifiant fiscal/);
    await expect(alert).toBeFocused();
    await expect(page.locator('#lease-fiscal_id')).toHaveAttribute('aria-invalid', 'true');
});

test('a correction keeps the reports already joined', async ({ page }) => {
    const full = {
        ...START.answers, start_date: '2027-02-01', landlord_kind: 'personne_physique', landlord_address: '3 quai de la Fosse',
        fiscal_id: '441090123456', building: 'collectif', ownership: 'copropriete', built: 'depuis 2005', heating: 'individuel',
        hot_water: 'individuelle', energy_cost: '500 €', energy_year: '2023', furnished_items: ['literie'],
    };
    await open(page, { lease_id: 'lease-1', annexes: ['dpe', 'erp'], answers: full }, '/leases/lease-1/edit');
    let body = '';
    await page.route('**/api/v1/leases/official/lease-1', (route) => {
        body = `${route.request().method()} ${route.request().postDataBuffer()?.toString('latin1')}`;
        return route.fulfill(json({ lease_id: 'lease-1' }));
    });
    await page.getByRole('button', { name: /Replace the lease|Remplacer le bail/ }).click();
    await page.waitForURL('**/leases/lease-1/sign');
    expect(body.startsWith('PUT')).toBe(true);
    expect(body.match(/name="keep"/g)).toHaveLength(2);
    expect(body).toContain('"fiscal_id":"441090123456"');
});

test('a landlord whose identity is not checked is sent to the check', async ({ page }) => {
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'] });
    await page.route('**/api/v1/leases/official/form**', (route) => route.fulfill(json({ detail: 'x' }, 403)));
    await page.goto('/applications/app-1/lease');
    await expect(page.getByRole('link', { name: /Check my identity|Contrôler mon identité/ })).toHaveAttribute('href', '/verification', { timeout: 15_000 });
});

test('the landlord cancels a lease after confirming', async ({ page }) => {
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'] });
    await page.route('**/api/v1/esign/leases/lease-1/status', (route) => route.fulfill(json({
        lease_id: 'lease-1', status: 'awaiting_signatures', your_party: 'landlord', you_signed: false, document_present: true,
        document_source: 'generated', legality_status: 'OFFICIAL_MODEL', legality_flags: [], legality_notes: [],
        signed_parties: ['tenant'], fully_signed: false })));
    await page.route('**/api/v1/leases/official/form**', (route) => route.fulfill(json(START)));
    let cancelled = 0;
    await page.route('**/api/v1/leases/lease-1/cancel', (route) => { cancelled += 1; return route.fulfill(json({ application_id: 'app-1' })); });
    await page.goto('/leases/lease-1/sign');
    await expect(page.getByText(/One of you has signed|L'un de vous a déjà signé/)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: /Correct the lease|Corriger le bail/ })).toHaveAttribute('href', '/leases/lease-1/edit');
    await page.getByRole('button', { name: /^(Cancel the lease|Annuler le bail)$/ }).click();
    expect(cancelled).toBe(0);
    await page.getByRole('button', { name: /Yes, cancel it|Oui, l'annuler/ }).click();
    await page.waitForURL('**/applications/app-1/lease');
    expect(cancelled).toBe(1);
});

test('a room with its charges included: the lease is for that room, and the rent is worked out', async ({ page }) => {
    const room = (n: number, area: number) => ({ room: n, room_surface: area, listed_total: 480, deposit: 480 });
    const { rent, charges, deposit, ...known } = START.answers;
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], full_name: 'Priya Sharma' });
    await page.route('**/api/v1/leases/official/form**', (route) => route.fulfill(json({ ...START, answers: { ...known, surface: 74, charges_mode: 'forfait' }, rooms: [room(1, 12), room(3, 10)] })));
    await page.goto('/applications/app-1/lease');
    await expect(page.getByText(/each tenant signs their own lease|chaque locataire signe son propre bail/)).toBeVisible({ timeout: 15_000 });
    await type(page, /^(Student lease|Bail étudiant)/).check();
    await page.locator('#lease-room').selectOption('1');
    await expect(page.locator('#lease-room_surface')).toHaveValue('12');
    await expect(page.getByText(/charges comprises|charges included/)).toBeVisible();
    await page.locator('#lease-charges').fill('60');
    await expect(page.locator('#lease-rent')).toHaveValue('420');
    await expect(page.locator('#lease-deposit')).toHaveValue('480');
    await page.locator('#lease-room').selectOption('3');
    await expect(page.locator('#lease-room_surface')).toHaveValue('10');
    await expect(page.locator('#lease-rent')).toHaveValue('420');

    let sent: any;
    await page.route('**/api/v1/leases/official/preview', (route) => { sent = route.request().postDataJSON(); return route.fulfill(json({ pdf: '', missing: [] })); });
    await page.getByRole('button', { name: /See a draft|Voir un projet/ }).click();
    await expect.poll(() => sent?.terms.room).toBe(3);
    expect(sent.terms).not.toHaveProperty('listed_total');
});

test('the energy certificate answers what is still empty', async ({ page }) => {
    await open(page);
    await page.route('**/api/v1/location/energy-certificate/**', (route) => route.fulfill(json({
        number: '2644E0031228S', dpe_rating: 'D', address: '1 rue de Test', expired: false,
        lease: { building: 'collectif', heating: 'individuel', hot_water: 'individuelle', built: 'de 1949 à 1974', surface: 66.8 } })));
    await page.locator('#dpe-number').fill('2644E0031228S');
    await page.getByRole('button', { name: /Look it up|Rechercher/ }).click();
    await expect(page.locator('#lease-heating')).toHaveValue('individuel');
    await expect(page.locator('#lease-built')).toHaveValue('de 1949 à 1974');
    await expect(page.locator('#lease-surface')).toHaveValue('21'); // the listing's own answer stays
});

test('the landlord chooses the type of lease first, and a mobility lease is their own PDF', async ({ page }) => {
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], full_name: 'Priya Sharma' });
    await page.route('**/api/v1/leases/official/form**', (route) => route.fulfill(json(START)));
    let sent: any;
    await page.route('**/api/v1/leases/create', (route) => { sent = route.request().postDataJSON(); return route.fulfill(json({ lease_id: 'lease-9' })); });
    await page.goto('/applications/app-1/lease');
    await expect(type(page, /Fits your listing|Correspond à votre annonce/)).toHaveAttribute('value', 'meuble', { timeout: 15_000 });
    await expect(page.locator('input[name="lease-type"]:checked')).toHaveCount(0);
    await expect(page.locator('#lease-rent')).toHaveCount(0);

    await type(page, /^(Mobility lease|Bail mobilité)/).check();
    await expect(page.locator('#lease-rent')).toHaveCount(0);
    await expect(page.locator('#own-deposit')).toHaveValue('0');
    await page.locator('#own-start_date').fill('2027-09-01');
    await page.getByRole('button', { name: /Add my PDF|Ajouter mon PDF/ }).click();
    await expect.poll(() => sent?.lease_type).toBe('mobilite');
});

for (const party of ['landlord', 'tenant']) {
    test(`a missing report holds up no signature: ${party}`, async ({ page }) => {
        await mockAuthSession(page, { role: party, available_roles: [party] });
        await page.route('**/api/v1/esign/leases/lease-1/status', (route) => route.fulfill(json({
            lease_id: 'lease-1', status: 'awaiting_signatures', your_party: party, you_signed: false, document_present: true,
            document_source: 'generated', legality_status: 'OFFICIAL_MODEL', legality_flags: [], legality_notes: [],
            files: ['notice', 'dpe'], reports_missing: ['erp'], signed_parties: [], fully_signed: false })));
        await page.goto('/leases/lease-1/sign');
        await expect(page.getByText(/(Not added yet|Pas encore ajouté).+(State of risks|risques)/)).toBeVisible({ timeout: 15_000 });
        await expect(page.getByRole('button', { name: /Information notice|Notice d'information/ })).toBeVisible();
        await expect(page.getByRole('button', { name: /^(Sign the lease|Signer le bail)$/ })).toBeVisible();
        const add = page.locator('input[name="report-erp"]');
        await expect(add).toHaveCount(party === 'landlord' ? 1 : 0);
        if (party === 'tenant') return;
        let posted = '';
        await page.route('**/api/v1/leases/lease-1/files/erp', (route) => { posted = route.request().method(); return route.fulfill(json({ kind: 'erp' }, 201)); });
        await add.setInputFiles(PDF);
        await expect.poll(() => posted).toBe('POST');
    });
}
