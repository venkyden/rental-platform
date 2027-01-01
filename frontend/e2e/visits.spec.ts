import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

// A student abroad and a home in France: every time shown is Paris time.
test.use({ timezoneId: 'Asia/Kolkata' });

const HOME = 'annonce-1';
const VISIT = {
    id: 'v1', property_id: HOME, property_title: 'Studio près du canal', start_time: '2027-06-08T08:00:00Z', end_time: '2027-06-08T08:30:00Z',
    is_video: false, room_index: null, room_label: null, is_host: false, is_booked: true, confirmed: false,
    visitor_name: null, address: null, meeting_link: null,
};
const LISTING = {
    id: HOME, landlord_id: 'someone-else', title: VISIT.property_title, property_type: 'studio', status: 'active', description: 'Calme.',
    city: 'Nantes', postal_code: '44000', country: 'France', bedrooms: 0, monthly_rent: '540.00', deposit: '540.00', charges: '40.00',
    photos: [], room_details: [], amenities: [], custom_amenities: [], public_transport: [], nearby_landmarks: [], created_at: '2026-12-01T00:00:00',
};

async function open(page: Page, path: string, mine: unknown[], role = 'tenant', checked = true, applications: unknown[] = []) {
    const calls: { method: string; path: string; body: unknown }[] = [];
    let visits = mine;
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role, available_roles: [role], identity_verified: checked });
    await page.route(/\/api\/v1\/applications\/me/, r => r.fulfill({ json: applications }));
    await page.route(new RegExp(`/api/v1/properties/${HOME}$`), r => r.fulfill({ json: { ...LISTING, landlord_id: role === 'landlord' ? 'test-user-id' : 'someone-else' } }));
    await page.route(/\/api\/v1\/visits\//, async r => {
        const { pathname } = new URL(r.request().url());
        if (r.request().method() !== 'GET') {
            calls.push({ method: r.request().method(), path: pathname.replace('/api/v1', ''), body: r.request().postDataJSON() });
            if (pathname.includes('/book/')) visits = [VISIT];
            return r.fulfill({ json: VISIT });
        }
        if (pathname.endsWith('/mine')) return r.fulfill({ json: visits });
        return r.fulfill({ json: [{ ...VISIT, is_booked: false }, { ...VISIT, id: 'v2', is_video: true, start_time: '2027-06-08T09:00:00Z' }] });
    });
    await page.goto(path);
    return calls;
}

test('someone who has applied asks for a time and still sees the visit after a reload', async ({ page }) => {
    const calls = await open(page, `/properties/${HOME}`, [], 'tenant', true, [{ id: 'a1', property_id: HOME }]);
    const panel = page.getByRole('region', { name: 'Visiter ce logement' });
    await expect(panel).toContainText('mardi 8 juin', { timeout: 45_000 });
    await panel.getByRole('button', { name: '11:00 · En vidéo' }).click();
    const request = page.getByRole('dialog', { name: 'Visiter ou candidater' });
    await expect(request.getByRole('textbox')).toHaveCount(0);
    await request.getByRole('button', { name: 'Envoyer' }).click();
    await expect(page.getByText('Demande envoyée au propriétaire')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Votre visite' })).toContainText('En attente de réponse');
    expect(calls).toEqual([{ method: 'POST', path: '/visits/book/v2', body: null }]);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Votre visite' })).toContainText('mardi 8 juin, 10:00');
});

test('a confirmed visit shows the address or the video link, and can be cancelled', async ({ page }) => {
    const calls = await open(page, '/visits', [
        { ...VISIT, confirmed: true, address: '4 rue des Lilas, 44000 Nantes' },
        { ...VISIT, id: 'v2', property_title: 'T2 en vidéo', is_video: true, confirmed: true, meeting_link: 'https://meet.jit.si/roomivo-x' },
    ]);
    const onSite = page.getByRole('article', { name: 'Studio près du canal' });
    await expect(onSite).toContainText('4 rue des Lilas, 44000 Nantes', { timeout: 45_000 });
    await expect(onSite).toContainText("Ne payez rien avant d'avoir signé le bail.");
    await expect(page.getByRole('link', { name: "Rejoindre l'appel vidéo" })).toHaveAttribute('href', 'https://meet.jit.si/roomivo-x');
    await onSite.getByRole('button', { name: 'Annuler la visite' }).click();
    expect(calls).toEqual([]);
    await onSite.getByRole('button', { name: 'Oui, annuler' }).click();
    await expect.poll(() => calls.map(c => `${c.method} ${c.path}`)).toEqual(['POST /visits/slots/v1/cancel']);
});

test('a landlord confirms one request and declines another', async ({ page }) => {
    const asked = { ...VISIT, is_host: true, visitor_name: 'Arjun' };
    const calls = await open(page, '/visits', [asked, { ...asked, id: 'v2', property_title: 'T2' }], 'landlord');
    const first = page.getByRole('article', { name: 'Studio près du canal' });
    await expect(first).toContainText('Avec Arjun', { timeout: 45_000 });
    await expect(first).toContainText("cette personne verra l'adresse");
    await first.getByRole('button', { name: 'Confirmer la visite' }).click();
    const second = page.getByRole('article', { name: 'T2' });
    await second.getByRole('button', { name: 'Refuser' }).click();
    await second.getByRole('button', { name: 'Oui, refuser' }).click();
    await expect.poll(() => calls.map(c => `${c.method} ${c.path}`)).toEqual(['POST /visits/slots/v1/confirm', 'DELETE /visits/slots/v2']);
});

test('a landlord offers a time in Paris time and keeps seeing the ones taken', async ({ page }) => {
    const calls = await open(page, `/properties/${HOME}`, [
        { ...VISIT, is_host: true, visitor_name: 'Arjun' }, { ...VISIT, id: 'v2', is_host: true, is_booked: false, start_time: '2027-06-08T09:00:00Z' },
    ], 'landlord');
    const panel = page.getByRole('region', { name: 'Créneaux de visite' });
    await expect(panel.getByRole('link', { name: 'Répondre' })).toHaveAttribute('href', '/visits', { timeout: 45_000 });
    await panel.getByLabel('Date').fill('2027-07-01');
    await panel.getByLabel('Heure').fill('18:00');
    await panel.getByLabel('Type de visite').selectOption('video');
    await panel.getByRole('button', { name: 'Ajouter ce créneau' }).click();
    await expect.poll(() => calls[0]?.body).toMatchObject([{ start_time: '2027-07-01T16:00:00.000Z', end_time: '2027-07-01T16:30:00.000Z', is_video: true }]);
    await panel.getByRole('button', { name: /Retirer le créneau du mardi 8 juin, 11:00/ }).click();
    await expect.poll(() => calls[1]?.path).toBe('/visits/slots/v2');
});

test('a conversation warns about payments and helps ask for a video visit', async ({ page }) => {
    await page.route(/\/api\/v1\/(inbox|conversations)/, r => r.fulfill({
        json: r.request().url().includes('/conversations/c1') ? {
            id: 'c1', property_id: HOME, property_title: VISIT.property_title, landlord_name: 'Anil', tenant_name: 'Arjun', subject: null,
            status: 'active', messages: [], created_at: '2026-12-30T10:00:00Z',
        } : [],
    }));
    await open(page, '/inbox?conversation=c1', []);
    await expect(page.getByText('Ne payez rien avant d\'avoir signé le bail.')).toBeVisible({ timeout: 45_000 });
    await page.getByRole('button', { name: 'Demander une visite vidéo' }).click();
    await expect(page.getByPlaceholder('Écrire un message…')).toHaveValue(/visiter le logement en vidéo/);
});

test('a landlord whose identity is not checked is asked to do that first', async ({ page }) => {
    await open(page, '/visits', [{ ...VISIT, is_host: true }], 'landlord', false);
    const card = page.getByRole('article');
    await expect(card).toContainText('Votre identité doit être contrôlée', { timeout: 45_000 });
    await expect(card.getByRole('link', { name: 'Faire contrôler mon identité' })).toHaveAttribute('href', '/verification');
    await expect(card.getByRole('button', { name: 'Confirmer la visite' })).toHaveCount(0);
});

for (const [state, line] of [
    ['confirmed', 'Visite confirmée : mardi 8 juin, 10:00 (heure de Paris).'],
    ['asked', 'Visite demandée : mardi 8 juin, 10:00 (heure de Paris).'],
]) {
    test(`the student's applications show the visit ${state} on its own home only`, async ({ page }) => {
        const sent = { tenant_id: 'test-user-id', created_at: '2026-12-31T10:00:00Z', updated_at: '2026-12-31T10:00:00Z' };
        await open(page, '/applications', [{ ...VISIT, confirmed: state === 'confirmed' }], 'tenant', true, [
            { ...sent, id: 'a1', property_id: HOME, status: state === 'confirmed' ? 'approved' : 'pending', property: { title: VISIT.property_title } },
            { ...sent, id: 'a2', property_id: 'annonce-2', status: 'pending', property: { title: 'T2' } },
        ]);
        await expect(page.getByText(line)).toHaveCount(1, { timeout: 45_000 });
        await expect(page.getByRole('link', { name: 'Voir la visite', exact: true })).toHaveAttribute('href', '/visits');
    });
}

test('lease pages have a title in the language of the page', async ({ page }) => {
    await open(page, '/leases', []);
    await expect(page).toHaveTitle('Mes baux | Roomivo', { timeout: 45_000 });
    await page.goto('/leases/l1/sign');
    await expect(page).toHaveTitle('Signature électronique | Roomivo', { timeout: 45_000 });
    await page.goto('/leases/l1/incident');
    await expect(page).toHaveTitle('Signaler un incident | Roomivo', { timeout: 45_000 });
});
