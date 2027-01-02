import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const ME = { kind: 'personne_physique', company_name: null, siren: null };
const SCI = { kind: 'sci_familiale', company_name: 'SCI DES ESSAIS', siren: '123456782' };
const BIO = 'Étudiante en master à Nantes, calme, je cherche pour un an.';

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.addInitScript(() => { localStorage.setItem('app-language', 'fr'); localStorage.setItem('cookie-consent', 'true'); });
});

const question = (page: Page) => page.getByRole('group', { name: 'À qui appartient le logement ?' });
const choose = (page: Page, reply: string) => question(page).getByRole('button', { name: reply, exact: true }).click();
const next = (page: Page) => page.getByRole('button', { name: 'Continuer', exact: true }).click();

/** The listing form, with the address and the home filled in: only the owner is left. */
async function listing(page: Page, { last = null as unknown, user = {} } = {}) {
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], ...user });
    const saved: any[] = [];
    let register: { status: number; json: unknown } = { status: 200, json: { name: 'SCI DES ESSAIS', active: true, you_run_it: true } };
    await page.route(/photon\.komoot\.io/, r => r.fulfill({ json: { features: [] } }));
    await page.route('**/location/enrich', r => r.fulfill({ json: { latitude: 47.2, longitude: -1.5 } }));
    await page.route(/\/home-owners(\?|$)/, r => r.fulfill({ json: { owner: last } }));
    await page.route(/\/home-owners\/company\//, r => r.fulfill(register));
    await page.route(/\/api\/v1\/properties(\/|$)/, r => {
        if (r.request().method() === 'POST' && !r.request().url().endsWith('media-session')) saved.push(r.request().postDataJSON());
        return r.fulfill({ json: { id: 'home-1', photos: [], verification_code: 'C', expires_at: '2030-01-01T00:00:00' } });
    });
    await page.goto('/properties/new');
    await expect(page.getByRole('heading', { name: 'Créer une annonce' })).toBeVisible({ timeout: 45_000 });
    await page.locator('#address-autocomplete-input').fill('12 rue des Essais');
    await page.locator('#zip-input').fill('44000');
    await page.locator('#city-input').fill('Nantes');
    await page.getByLabel('Surface habitable').fill('21');
    await page.getByRole('group', { name: 'Est-il meublé ?' }).getByRole('button', { name: 'Oui' }).click();
    const save = async () => {
        await page.getByLabel(/^Loyer mensuel/).fill('540');
        await page.getByRole('group', { name: /Les charges sont-elles/ }).getByRole('button', { name: 'Non' }).click();
        await next(page);
        await expect.poll(() => saved.length).toBe(1);
        return saved[0].owner;
    };
    return { save, answerWith: (status: number, json: unknown) => { register = { status, json }; } };
}

test('the landlord says who owns the home before going on', async ({ page }) => {
    const { save } = await listing(page);
    await next(page);
    await expect(page.getByText('Indiquez à qui appartient le logement.')).toBeVisible();
    await choose(page, 'À moi');
    await expect(page.getByLabel('Numéro SIREN')).toHaveCount(0);
    await next(page);
    expect(await save()).toEqual({ kind: 'personne_physique' });
});

test('a family company is named from the public register', async ({ page }) => {
    const { save } = await listing(page);
    await choose(page, 'À une SCI familiale');
    await next(page);
    await expect(page.getByText('Indiquez le numéro SIREN (9 chiffres) et le nom de la société.')).toBeVisible();
    await page.getByLabel('Numéro SIREN').fill('123 456 782');
    await expect(page.getByLabel('Nom de la société')).toHaveValue('SCI DES ESSAIS');
    await expect(page.getByText(/Votre nom figure parmi les dirigeants/)).toBeVisible();
    await next(page);
    expect(await save()).toEqual({ kind: 'sci_familiale', siren: '123 456 782', company_name: 'SCI DES ESSAIS' });
});

test('a silent register, an unknown number or a closed company never lose the landlord', async ({ page }) => {
    const { save, answerWith } = await listing(page);
    await choose(page, 'À une autre société');
    const siren = page.getByLabel('Numéro SIREN');
    answerWith(200, { name: 'ANCIENNE SARL', active: false, you_run_it: false });
    await siren.fill('111111111');
    await expect(page.getByText(/cette société est fermée/)).toBeVisible();
    await expect(page.getByText(/Votre nom n'apparaît pas parmi les dirigeants/)).toBeVisible();
    answerWith(404, { detail: 'company_unknown' });
    await siren.fill('222222222');
    await expect(page.getByText(/ne figure pas dans le registre public/)).toBeVisible();
    await expect(page.getByLabel('Nom de la société')).toHaveValue('');
    answerWith(503, { detail: 'company_register_unavailable' });
    await siren.fill('333333333');
    await expect(page.getByText(/Le registre public ne répond pas/)).toBeVisible();
    await page.getByLabel('Nom de la société').fill('Ma société');
    await next(page);
    expect(await save()).toMatchObject({ kind: 'personne_morale', company_name: 'Ma société' });
});

test('someone who manages for others is told where to go', async ({ page }) => {
    await listing(page);
    await choose(page, 'Je gère pour quelqu\'un d\'autre');
    await expect(page.getByRole('link', { name: /Créer un compte agence/ })).toHaveAttribute('href', '/auth/register?role=property_manager');
    await next(page);
    await expect(page.getByText(/Ce compte est réservé aux propriétaires/)).toBeVisible();
    await expect(question(page)).toBeVisible();
});

test('the next home starts from the last answer', async ({ page }) => {
    await listing(page, { last: SCI });
    await expect(question(page).getByRole('button', { name: 'À une SCI familiale' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel('Nom de la société')).toHaveValue('SCI DES ESSAIS');
});

test('an agency is not asked', async ({ page }) => {
    await listing(page, { user: { role: 'property_manager', available_roles: ['property_manager'] }, last: ME });
    await expect(question(page)).toHaveCount(0);
});

async function home(page: Page, user = {}) {
    await mockAuthSession(page, { bio: BIO, preferences: {}, ...user });
    const sent: string[] = [];
    await page.route(/\/api\/v1\/applications\/me/, r => r.fulfill({ json: [] }));
    await page.route(/\/api\/v1\/visits\//, r => r.fulfill({ json: [] }));
    await page.route(/\/api\/v1\/properties\/annonce-1$/, r => r.fulfill({ json: {
        id: 'annonce-1', landlord_id: 'someone-else', title: 'Studio près du canal', property_type: 'studio', status: 'active', city: 'Nantes',
        postal_code: '44000', country: 'France', bedrooms: 0, monthly_rent: '540.00', photos: [], room_details: [], amenities: [],
        custom_amenities: [], public_transport: [], nearby_landmarks: [], created_at: '2026-12-01T00:00:00' } }));
    await page.route(/\/onboarding\/preferences$/, r => { sent.push(JSON.stringify(r.request().postDataJSON())); return r.fulfill({ json: {} }); });
    await page.route(/\/api\/v1\/applications$/, r => { sent.push('application'); return r.fulfill({ status: 201, json: {} }); });
    await page.goto('/properties/annonce-1');
    await page.getByRole('button', { name: /candidater/i }).last().click({ timeout: 45_000 });
    return sent;
}
const panel = (page: Page) => page.getByRole('dialog');

test('a student gives their situation once, with the first application', async ({ page }) => {
    const sent = await home(page);
    const situation = panel(page).getByRole('group', { name: /Quelle est votre situation/ });
    const send = panel(page).getByRole('button', { name: 'Envoyer' });
    await expect(send).toBeDisabled();
    await situation.getByRole('button', { name: 'Étudiant' }).click();
    await send.click();
    await expect(panel(page)).toHaveCount(0);
    expect(sent).toEqual(['{"responses":{"situation":"student"}}', 'application']);
});

test('a student who already answered is not asked again', async ({ page }) => {
    await home(page, { preferences: { tenant: { situation: 'retired' } } });
    await expect(panel(page).getByRole('button', { name: 'Envoyer' })).toBeEnabled();
    await expect(panel(page).getByRole('group', { name: /Quelle est votre situation/ })).toHaveCount(0);
});

test('the situation can be changed in the settings', async ({ page }) => {
    await mockAuthSession(page);
    await page.route('**/onboarding/status', r => r.fulfill({ json: { preferences: { situation: 'student' }, active_role: 'tenant' } }));
    let sent: unknown;
    await page.route(/\/onboarding\/preferences$/, r => { sent = r.request().postDataJSON(); return r.fulfill({ json: {} }); });
    await page.goto('/settings/preferences');
    await page.getByRole('button', { name: /Votre situation\s*Étudiant/ }).click({ timeout: 45_000 });
    await page.getByRole('button', { name: 'Salarié' }).click();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('button', { name: /Votre situation\s*Salarié/ })).toBeVisible();
    expect(sent).toEqual({ responses: { situation: 'young_professional' } });
});
