import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

// Not a real id: CI runs a server that would answer 404 to an unknown one, and that is final.
const ID = 'brouillon-1';
const PHOTO = (n: number) => `https://cdn.example/properties/${ID}/p${n}.jpg`;
const HOME = {
    id: ID, landlord_id: 'test-user-id', title: 'Studio près du canal', description: 'Studio calme.', property_type: 'studio',
    address_line1: '12 rue des Essais', address_line2: null, city: 'Nantes', postal_code: '44000', country: 'France',
    bedrooms: 0, bathrooms: '1', size_sqm: '21.50', monthly_rent: '540.00', deposit: '540.00', charges: '40.00',
    charges_included: false, furnished: false, status: 'draft', dpe_rating: 'C', dpe_value: 150, ges_value: 25,
    room_details: [], amenities: ['balcony'], custom_amenities: ['Hamac'], public_transport: ['🚊 Commerce — 250m'],
    nearby_landmarks: ['🥖 Boulangerie — 90m'], accepted_tenant_types: ['student'], views_count: 0,
    created_at: '2026-12-01T00:00:00', photos: [1, 2, 3].map(n => ({ url: PHOTO(n), media_type: 'photo' })),
};

async function owner(page: Page, home: Record<string, unknown> = {}, checked = true) {
    const calls: { method: string; path: string; body: unknown }[] = [];
    let photos = HOME.photos;
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], bio: 'Une présentation.', identity_verified: checked });
    await page.route(/cdn\.example/, route => route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }));
    await page.route(new RegExp(`/api/v1/properties/${ID}`), route => {
        const url = new URL(route.request().url());
        const method = route.request().method();
        const body = route.request().postDataJSON();
        if (method !== 'GET') calls.push({ method, path: url.pathname.split(ID)[1] + (url.searchParams.get('url') ?? ''), body });
        if (url.pathname.endsWith('/photos')) {
            photos = method === 'DELETE'
                ? photos.filter(p => p.url !== url.searchParams.get('url'))
                : (body.order as string[]).map(u => ({ url: u, media_type: 'photo' }));
            return route.fulfill({ json: { photos } });
        }
        if (url.pathname.endsWith('/publish')) {
            return route.fulfill({ status: 409, json: { detail: { code: 'dpe_class_not_rentable', en: 'Class G.', fr: 'Ce logement est classé G.' } } });
        }
        return route.fulfill({ json: { ...HOME, ...home, photos } });
    });
    return calls;
}

test('saving an edit keeps what the landlord did not touch', async ({ page }) => {
    const calls = await owner(page);
    await page.goto(`/properties/${ID}/edit`);
    await page.getByRole('button', { name: 'Récapitulatif' }).click({ timeout: 45_000 });
    await page.locator('#declaration-checkbox').check({ force: true });
    await page.getByRole('button', { name: 'Enregistrer les modifications' }).click();
    await expect.poll(() => calls.length).toBe(1);
    expect(calls[0].body).toMatchObject({
        bedrooms: 0, size_sqm: 21.5, monthly_rent: 540, charges: 40, amenities: HOME.amenities,
        custom_amenities: HOME.custom_amenities, public_transport: HOME.public_transport, nearby_landmarks: HOME.nearby_landmarks,
    });
});

test('photos can be removed and put in order', async ({ page }) => {
    const calls = await owner(page);
    page.on('dialog', dialog => dialog.accept());
    await page.goto(`/properties/${ID}/edit`);
    await page.getByRole('button', { name: 'Équipements', exact: true }).click({ timeout: 45_000 });
    await page.getByRole('button', { name: 'Placer la photo 3 avant' }).click();
    await expect.poll(() => calls.at(-1)?.body).toEqual({ order: [PHOTO(1), PHOTO(3), PHOTO(2)] });
    await page.getByRole('button', { name: 'Retirer la photo 1' }).click();
    await expect(page.getByRole('button', { name: /Retirer la photo/ })).toHaveCount(2);
    expect(calls.at(-1)).toMatchObject({ method: 'DELETE', path: `/photos${PHOTO(1)}` });
});

test('the owner can open a draft, and a refused publication says why', async ({ page }) => {
    await owner(page, { dpe_rating: 'G' });
    await page.goto(`/properties/${ID}`);
    await expect(page.getByRole('heading', { name: HOME.title })).toBeVisible({ timeout: 45_000 });
    await page.getByRole('button', { name: /^Publier l.annonce$/ }).click();
    await expect(page.getByText('Ce logement est classé G.')).toBeVisible();
});

test('a draft is previewed, and waits for the ID check', async ({ page }) => {
    const calls = await owner(page, {}, false);
    await page.goto(`/properties/${ID}`);
    await expect(page.getByRole('heading', { name: 'Voici ce que verront les étudiants' })).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('link', { name: 'Faire contrôler mon identité' })).toHaveAttribute('href', '/verification');
    await expect(page.getByRole('button', { name: /^Publier/ })).toHaveCount(0);
    expect(calls).toEqual([]);
});

test('a live listing can be paused', async ({ page }) => {
    const calls = await owner(page, { status: 'active' });
    await page.goto(`/properties/${ID}`);
    await page.getByRole('button', { name: 'Mettre en pause' }).click({ timeout: 45_000 });
    await expect(page.getByText(/Annonce en pause/)).toBeVisible();
    expect(calls).toMatchObject([{ method: 'PUT', path: '/archive' }]);
});

test('someone else gets the usual page for a listing that is not there', async ({ page }) => {
    await owner(page);
    await page.route(new RegExp(`/api/v1/properties/${ID}`), route => route.fulfill({ status: 403, json: { detail: 'no' } }));
    await page.goto(`/properties/${ID}`);
    await expect(page.getByText('404')).toBeVisible({ timeout: 45_000 });
});

// A past date reads "now", so the date shown is always one to come.
const NEXT_YEAR = new Date().getFullYear() + 1;
// Most photos are taken with a phone held upright.
for (const screen of [{ name: 'phone', width: 390, height: 844, least: 300 }, { name: 'computer', width: 1400, height: 779, least: 440 }]) {
    test(`an upright photo is shown large on a ${screen.name}`, async ({ page }) => {
        await page.setViewportSize(screen);
        await owner(page, { available_from: `${NEXT_YEAR}-01-02`, status: 'active', landlord_id: 'someone-else' });
        await page.route(/cdn\.example/, route => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="1350" height="1800"><rect width="1350" height="1800" fill="#7aa58d"/></svg>' }));
        await page.goto(`/properties/${ID}`);
        const photo = page.locator(`img[src="${PHOTO(1)}"]`).first();
        await expect(photo).toBeVisible({ timeout: 45_000 });
        const frame = (await photo.boundingBox())!;
        expect(Math.min(frame.width, frame.height * 3 / 4)).toBeGreaterThan(screen.least);
        expect(frame.height).toBeLessThanOrEqual(screen.height * 0.8 + 1);
        // The date stays on one line, inside its card.
        const date = page.getByText(`2 janvier ${NEXT_YEAR}`, { exact: true }).first();
        expect((await date.boundingBox())!.height).toBeLessThan(25);
    });
}

test('the browser may play a listing video, stored or just filmed', async ({ page }) => {
    await page.route(/cdn\.example/, route => route.fulfill({ status: 404 }));
    await page.goto('/auth/login');
    const refused = await page.evaluate(async () => {
        const seen: string[] = [];
        document.addEventListener('securitypolicyviolation', e => seen.push(e.effectiveDirective));
        for (const src of ['https://cdn.example/tour.mp4', URL.createObjectURL(new Blob(['x'], { type: 'video/mp4' }))]) {
            const video = document.createElement('video');
            await new Promise(done => { video.onerror = done; video.src = src; });
        }
        return seen;
    });
    expect(refused).toEqual([]);
});

test('a video the browser cannot play is offered as a download', async ({ page }) => {
    const video = 'https://cdn.example/tour.mp4';
    await owner(page);
    await page.route(new RegExp(`/api/v1/properties/${ID}$`), route => route.fulfill({ json: { ...HOME, photos: [...HOME.photos, { url: video, media_type: 'video' }] } }));
    await page.goto(`/properties/${ID}`);
    await expect(page.getByText('Votre navigateur ne peut pas lire cette vidéo.')).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('link', { name: 'Télécharger la vidéo' })).toHaveAttribute('href', video);
});
