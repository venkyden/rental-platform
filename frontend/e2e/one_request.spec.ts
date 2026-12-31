import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const HOME = 'annonce-1';
const TIME = { id: 'v1', property_id: HOME, start_time: '2027-06-08T08:00:00Z', end_time: '2027-06-08T08:30:00Z', is_video: false, room_index: null, room_label: null };
const LISTING = {
    id: HOME, landlord_id: 'someone-else', title: 'Studio près du canal', property_type: 'studio', status: 'active', description: 'Calme.',
    city: 'Nantes', postal_code: '44000', country: 'France', bedrooms: 0, monthly_rent: '540.00', deposit: '540.00', charges: '40.00',
    photos: [], room_details: [], amenities: [], custom_amenities: [], public_transport: [], nearby_landmarks: [], created_at: '2026-12-01T00:00:00',
};
const BIO = 'Étudiante en master à Nantes, calme, je cherche pour un an.';

test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 700 });
    await page.addInitScript(() => { localStorage.setItem('app-language', 'fr'); localStorage.setItem('cookie-consent', 'true'); });
});

async function open(page: Page, times: unknown[] = [TIME]) {
    const sent: { path: string; body: any }[] = [];
    let answer = { status: 201, json: {} as unknown };
    await page.route(/\/api\/v1\/applications\/me/, r => r.fulfill({ json: [] }));
    await page.route(new RegExp(`/api/v1/properties/${HOME}$`), r => r.fulfill({ json: LISTING }));
    await page.route(/\/api\/v1\/visits\//, r => {
        if (r.request().method() === 'GET') return r.fulfill({ json: r.request().url().includes('/mine') ? [] : times });
        sent.push({ path: 'visit', body: null });
        return r.fulfill({ json: {} });
    });
    await page.route(/\/api\/v1\/applications$/, r => {
        sent.push({ path: 'application', body: r.request().postDataJSON() });
        return r.fulfill(answer);
    });
    await page.goto(`/properties/${HOME}`);
    await expect(page.getByRole('heading', { name: LISTING.title }).first()).toBeVisible({ timeout: 45_000 });
    return { sent, answerWith: (status: number, detail: string) => { answer = { status, json: { detail } }; } };
}

const panel = (page: Page) => page.getByRole('dialog', { name: 'Visiter ou candidater' });

test('three clicks send a visit request and an application together', async ({ page }) => {
    await mockAuthSession(page, { role: 'tenant', available_roles: ['tenant'], bio: BIO });
    const { sent } = await open(page);
    await page.getByRole('button', { name: 'Visiter ou candidater' }).last().click();
    await panel(page).getByRole('button', { name: '10:00 · Sur place' }).click();
    const send = panel(page).getByRole('button', { name: 'Envoyer' });
    await expect(send).toBeInViewport({ ratio: 1 });
    await send.click();
    await expect(page.getByText('Candidature et demande de visite envoyées')).toBeVisible();
    await expect(panel(page)).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Voir ma candidature' }).last()).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toMatchObject({ property_id: HOME, visit_slot_id: 'v1' });
    expect(sent[0].body.cover_letter).toContain('Studio près du canal');
});

test('a visit alone can be asked for, from the time shown on the page', async ({ page }) => {
    await mockAuthSession(page, { role: 'tenant', available_roles: ['tenant'] });
    const { sent } = await open(page);
    await page.getByRole('region', { name: 'Visiter ce logement' }).getByRole('button', { name: /10:00/ }).click();
    await expect(panel(page).getByRole('button', { name: /10:00/ })).toHaveAttribute('aria-pressed', 'true');
    await panel(page).getByLabel('Envoyer aussi ma candidature').uncheck();
    await expect(panel(page).getByRole('textbox')).toHaveCount(0);
    await panel(page).getByRole('button', { name: 'Envoyer' }).click();
    await expect(page.getByText('Demande envoyée au propriétaire')).toBeVisible();
    expect(sent.map(s => s.path)).toEqual(['visit']);
});

test('the presentation is asked for once, in the same panel', async ({ page }) => {
    await mockAuthSession(page, { role: 'tenant', available_roles: ['tenant'], bio: null });
    let saved = '';
    await page.route(/\/api\/v1\/auth\/me$/, r => {
        if (r.request().method() !== 'PATCH') return r.fallback();
        saved = r.request().postDataJSON().bio;
        return r.fulfill({ json: {} });
    });
    const { sent } = await open(page, []);
    await page.getByRole('button', { name: 'Candidater' }).last().click();
    const form = page.getByRole('dialog', { name: 'Candidater pour ce logement' });
    const send = form.getByRole('button', { name: 'Envoyer' });
    await expect(send).toBeDisabled();
    await form.getByLabel('Quelques mots sur vous').fill(BIO);
    await send.click();
    await expect(form).toHaveCount(0);
    expect(saved).toBe(BIO);
    expect(sent[0].body.visit_slot_id).toBeNull();
});

test('when the time has just been taken, the message is kept', async ({ page }) => {
    await mockAuthSession(page, { role: 'tenant', available_roles: ['tenant'], bio: BIO });
    const { answerWith } = await open(page);
    answerWith(409, 'visit_time_taken');
    await page.getByRole('button', { name: 'Visiter ou candidater' }).last().click();
    await panel(page).getByRole('button', { name: /10:00/ }).click();
    await panel(page).getByRole('textbox').fill('Bonjour, je cherche pour septembre.');
    await panel(page).getByRole('button', { name: 'Envoyer' }).click();
    await expect(page.getByText(/n'est plus libre|n'est plus disponible/)).toBeVisible();
    await expect(panel(page).getByRole('textbox')).toHaveValue('Bonjour, je cherche pour septembre.');
});

test('the landlord confirms the visit next to the application', async ({ page }) => {
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], identity_verified: true });
    let confirmed = false;
    await page.route(/\/api\/v1\/applications\/received/, r => r.fulfill({ json: [{
        id: 'a1', property_id: HOME, status: 'pending', cover_letter: 'Bonjour, je cherche pour un an.', created_at: '2026-12-31T10:00:00',
        property: { id: HOME, title: LISTING.title, city: 'Nantes' },
        tenant: { id: 's1', full_name: 'Arjun Mehta', bio: BIO, identity_verified: true },
        visit: { ...TIME, property_title: LISTING.title, is_host: true, is_booked: true, confirmed, visitor_name: 'Arjun', address: null, meeting_link: null },
    }] }));
    await page.route(/\/api\/v1\/visits\/slots\/v1\/confirm/, r => { confirmed = true; return r.fulfill({ json: {} }); });
    await page.goto('/applications/received');
    await expect(page.getByText('Bonjour, je cherche pour un an.')).toBeVisible({ timeout: 45_000 });
    await page.getByRole('button', { name: 'Confirmer la visite' }).click();
    await expect(page.getByRole('button', { name: 'Confirmer la visite' })).toHaveCount(0);
    await expect(page.getByText('Confirmée', { exact: false }).first()).toBeVisible();

    // Writing to the applicant needs their id only: their email address never reaches this page.
    let sent = {};
    await page.route(/\/api\/v1\/conversations$/, r => { sent = r.request().postDataJSON(); return r.fulfill({ json: { id: 'c1' } }); });
    await page.getByRole('button', { name: /question/ }).click();
    await page.getByLabel(/question/).fill('Quand arrivez-vous ?');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await expect.poll(() => sent).toEqual({ property_id: HOME, tenant_id: 's1', initial_message: 'Quand arrivez-vous ?' });
});
