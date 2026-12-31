import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const ID = 'annonce-1'; // see listing_photos.spec.ts
const HOME = {
    id: ID, landlord_id: 'someone-else', title: 'Studio près du canal', property_type: 'studio', status: 'active',
    description: '### English\nQuiet studio.\n\n### Français\nStudio au calme.',
    address_line1: null, city: 'Nantes', postal_code: '44000', country: 'France', latitude: null, longitude: null,
    bedrooms: 0, bathrooms: '1.0', size_sqm: '21.50', floor_number: null, monthly_rent: '540.00', deposit: '540.00', charges: '40.00',
    charges_included: false, furnished: false, photos: [], room_details: [], amenities: ['balcony'], custom_amenities: [],
    public_transport: ['🚊 Commerce'], nearby_landmarks: ['🥖 Boulangerie'], natural_risks_compliant: true, dpe_rating: 'C', dpe_value: 150,
    loyer_reference: '15.20', loyer_reference_majore: '18.24', views_count: 0, created_at: '2026-12-01T00:00:00',
};

async function visit(page: Page, home: Record<string, unknown> = {}, session: Record<string, unknown> = {}, applications: unknown[] = []) {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: 'tenant', available_roles: ['tenant'], ...session });
    await page.route(/\/api\/v1\/applications\/me/, route => route.fulfill({ json: applications }));
    await page.route(/\/api\/v1\/visits\/slots/, route => route.fulfill({ json: [] }));
    await page.route(new RegExp(`/api/v1/properties/${ID}$`), route => route.fulfill({ json: { ...HOME, ...home } }));
    await page.goto(`/properties/${ID}`);
    await expect(page.getByRole('heading', { name: HOME.title })).toBeVisible({ timeout: 45_000 });
    return page.locator('main').last();
}

test('a French reader gets French, and only what the landlord gave', async ({ page }) => {
    const main = await visit(page);
    await expect(main).toContainText('Studio au calme.');
    for (const text of ['21,5 m²', '540 €', 'Balcon', 'Charges en sus', 'Encadrement des loyers', '150 kWh/m²/an'])
        await expect(main).toContainText(text);
    // English, internal words, and figures nobody gave.
    await expect(main).not.toContainText(/###|Quiet|MEDIUM|OCR|Rent Control|Compliant|Neighborhood|min walk|year|N\/A|0 kg|0 chambre|Rez-de-chaussée|Mon patrimoine|à partir du ?Imm/i);
    await expect(page.getByRole('button', { name: "Partager l'annonce" })).toBeVisible();
});

test('rooms show what is known about them', async ({ page }) => {
    const main = await visit(page, {
        property_type: 'apartment', bedrooms: 1, floor_number: 0,
        room_details: [{ surface: 11, capacity: 1, bedding: 'Double' }],
    });
    await expect(main).toContainText('Chambre 1');
    await expect(main).toContainText('Lit double');
    await expect(main).toContainText('Rez-de-chaussée');
    await expect(main).not.toContainText(/Unfurnished|Space 1|Bedroom|Available from/i);
});

test('someone who has applied is sent to their application', async ({ page }) => {
    const main = await visit(page, {}, {}, [{ id: 'a1', property_id: ID, status: 'pending' }]);
    await expect(main.getByRole('link', { name: 'Voir ma candidature' })).toHaveAttribute('href', '/applications');
    await expect(main.getByRole('button', { name: 'Candidater' })).toHaveCount(0);
});

test('the landlord adds visit times in French', async ({ page }) => {
    const main = await visit(page, { landlord_id: 'test-user-id' }, { role: 'landlord', available_roles: ['landlord'] });
    await expect(main.getByRole('heading', { name: 'Créneaux de visite' })).toBeVisible();
    const box = await main.getByRole('button', { name: 'Ajouter ce créneau' }).boundingBox();
    expect(box!.width).toBeGreaterThan(150); // it was squeezed to a few pixels
    await expect(main).not.toContainText(/Protocol|Provision|Asset|No slots/i);
});

test('photos are shown whole and large, the video plays on the page, and the map pin is an image', async ({ page }) => {
    const photo = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="teal"/></svg>')}`;
    // Still loading: a video that fails is replaced by a download link.
    await page.route('https://media.test/**', () => {});
    const main = await visit(page, {
        property_type: 'apartment', bedrooms: 2, latitude: '47.2', longitude: '-1.5', is_colocation: true, charges_included: true, charges: null,
        photos: [{ url: photo, room_index: 1, room_label: 'Room 2', media_type: 'photo' }, { url: 'https://media.test/tour.mp4', media_type: 'video' }],
        room_details: [{ surface: 11, status: 'occupied' }, { surface: 12, available_from: '2099-01-02' }],
    });
    const shown = main.getByRole('img', { name: 'Studio près du canal - Chambre 2' });
    await expect(shown).toHaveCSS('object-fit', 'contain');
    expect((await shown.boundingBox())!.height).toBeGreaterThan(400); // it was a 276-pixel strip
    await expect(main.locator('video[controls]')).toHaveAttribute('src', 'https://media.test/tour.mp4');
    await expect(main).toContainText('Visite filmée');
    await expect(main).toContainText('2 janvier 2099');
    await expect(main).not.toContainText(/Room 2|Walkthrough|Immédiatement|Non précisé/i);
    await expect(page.locator('.leaflet-marker-icon')).toHaveAttribute('src', /marker-icon.*\.png/);
});

test('a photo opens on the whole screen, and zooms in and out', async ({ page }) => {
    const photo = (colour: string) => ({ url: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200"><rect width="900" height="1200" fill="${colour}"/></svg>`)}`, media_type: 'photo' });
    const main = await visit(page, { photos: [photo('teal'), photo('navy')] });
    await main.getByRole('button', { name: 'Agrandir la photo' }).click();
    const viewer = page.getByRole('dialog', { name: HOME.title });
    const image = viewer.getByRole('img');
    const width = async () => (await image.boundingBox())!.width;
    const whole = await width();
    await expect(viewer.getByRole('button', { name: 'Zoom arrière' })).toBeDisabled();
    await viewer.getByRole('button', { name: 'Zoom avant' }).click();
    await expect.poll(width).toBeCloseTo(whole * 1.5, -1);
    await viewer.getByRole('button', { name: 'Zoom arrière' }).click();
    await expect.poll(width).toBeCloseTo(whole, -1);
    await image.click();
    await expect.poll(width).toBeGreaterThan(whole * 1.5);
    await viewer.getByRole('button', { name: 'Photo suivante' }).click();
    await expect(image).toHaveAttribute('src', /navy/);
    await expect.poll(width).toBeCloseTo(whole, -1);
    await page.keyboard.press('Escape');
    await expect(viewer).toHaveCount(0);
    await expect(main).toContainText('2 / 2');
});

test('on a phone the price and the button stay in reach', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(() => localStorage.setItem('cookie-consent', 'true'));
    await visit(page);
    const apply = page.getByRole('button', { name: 'Candidater' }).last();
    await expect(apply).toBeInViewport();
    await page.mouse.wheel(0, 3000);
    await expect(apply).toBeInViewport();
    await apply.click({ timeout: 5000 });
    await expect(page.getByRole('dialog')).toContainText('Candidater pour ce logement');
});

test('the owner has no apply bar', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await visit(page, { landlord_id: 'test-user-id' }, { role: 'landlord', available_roles: ['landlord'] });
    await expect(page.getByRole('button', { name: 'Candidater' })).toHaveCount(0);
});

test('a search result shows a photo, even when the filmed tour comes first', async ({ page }) => {
    const photo = 'https://media.test/room.jpg';
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page);
    await page.route(/\/api\/v1\/properties(\?|$)/, route => route.fulfill({ json: [{ ...HOME, photos: [{ url: 'https://media.test/tour.mp4', media_type: 'video' }, { url: photo, media_type: 'photo' }] }] }));
    await page.goto('/search');
    await expect(page.getByRole('img', { name: HOME.title })).toHaveAttribute('src', new RegExp(encodeURIComponent(photo).replace(/[.]/g, '\\.') + '|' + photo), { timeout: 45_000 });
    await expect(page.getByRole('button', { name: 'Ajouter aux favoris' })).toBeVisible();
});
