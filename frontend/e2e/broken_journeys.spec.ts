import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

/** Journeys that lost what people typed, hid a button or said nothing. */
const HOME = 'annonce-1';
const LISTING = {
    id: HOME, landlord_id: 'someone-else', title: 'Studio près du canal', property_type: 'studio', status: 'active', description: 'Calme.',
    city: 'Nantes', postal_code: '44000', country: 'France', bedrooms: 0, monthly_rent: '540.00', deposit: '540.00', charges: '40.00',
    photos: [], room_details: [], amenities: [], custom_amenities: [], public_transport: [], nearby_landmarks: [], created_at: '2026-12-01T00:00:00',
};
const PHONE = { width: 360, height: 600 };
const SLOW = { timeout: 45_000 };

async function signIn(page: Page, user: Record<string, unknown> = {}) {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, user);
}

test('refreshing a page waits for the sign-in instead of showing nothing', async ({ page }) => {
    await signIn(page);
    await page.route('**/auth/refresh', async r => {
        await new Promise(done => setTimeout(done, 1500));
        return r.fulfill({ json: { access_token: 'test-token', token_type: 'bearer' } });
    });
    const signedOut: string[] = [];
    await page.route(/\/api\/v1\/leases\/lease-1$/, r => {
        if (!r.request().headers().authorization) { signedOut.push(r.request().url()); return r.fulfill({ status: 401, json: {} }); }
        return r.fulfill({ json: { id: 'lease-1', property_id: HOME, property: { title: 'Studio près du canal' } } });
    });
    const loaded = page.waitForResponse(r => /leases\/lease-1$/.test(r.url()) && r.request().method() === 'GET', SLOW);
    await page.goto('/leases/lease-1/incident');
    expect((await loaded).status()).toBe(200);
    expect(signedOut).toEqual([]);
});

test('your own chat messages are readable', async ({ page }) => {
    await signIn(page);
    await page.route('**/api/v1/inbox/unread-count', r => r.fulfill({ json: { total_unread: 0, by_property: {} } }));
    await page.route(/\/api\/v1\/inbox(\?.*)?$/, r => r.fulfill({ json: [] }));
    await page.route('**/api/v1/conversations/conv-1/read', r => r.fulfill({ json: {} }));
    await page.route('**/api/v1/conversations/conv-1', r => r.fulfill({ json: {
        id: 'conv-1', property_id: HOME, property_title: LISTING.title, landlord_name: 'Anil', tenant_name: 'Test User', subject: null, status: 'active',
        messages: [{ id: 'm1', conversation_id: 'conv-1', sender_id: 'test-user-id', sender_name: 'Test User', content: 'Est-ce libre en janvier ?',
            message_type: 'text', metadata: {}, is_read: true, created_at: '2026-12-01T10:00:00Z' }],
    } }));
    await page.goto('/inbox?conversation=conv-1');
    await expect(page.getByText('Est-ce libre en janvier ?')).toHaveCSS('color', /rgb\(255, 255, 255\)|oklch\(1 |#fff/, SLOW);
});

test('the password can be changed on a phone', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await signIn(page);
    await page.goto('/settings/account');
    await page.getByRole('button', { name: 'Sécurité', exact: true }).click(SLOW);
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
});

test('the cookie question stays off the sign-in form and comes on the next page', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await page.route('**/auth/refresh', r => r.fulfill({ status: 401, json: {} }));
    await page.goto('/auth/login');
    await expect(page.locator('input[type="password"]').first()).toBeVisible(SLOW);
    const banner = page.locator('section[aria-labelledby="cookie-banner-title"]');
    await page.waitForTimeout(2500); // the banner used to appear after 1.5 s
    await expect(banner).toHaveCount(0);
    await page.goto('/');
    await expect(banner).toBeVisible(SLOW);
});

test('applying on a small phone: the letter survives the presentation we ask for', async ({ page }) => {
    await page.setViewportSize(PHONE);
    await signIn(page);
    let bio = false;
    await page.route(/\/api\/v1\/applications\/me/, r => r.fulfill({ json: [] }));
    await page.route(new RegExp(`/api/v1/properties/${HOME}$`), r => r.fulfill({ json: LISTING }));
    await page.route(/\/api\/v1\/visits\//, r => r.fulfill({ json: [] }));
    const letters: string[] = [];
    await page.route(/\/api\/v1\/applications$/, r => {
        letters.push(r.request().postDataJSON().cover_letter);
        return bio ? r.fulfill({ status: 201, json: {} }) : r.fulfill({ status: 422, json: { detail: 'tenant_bio_required' } });
    });
    await page.goto(`/properties/${HOME}`);
    await page.getByRole('button', { name: /^(Postuler|Candidater|Je postule)/ }).first().click(SLOW);
    const dialog = page.getByRole('dialog', { name: 'Candidater pour ce logement' });
    await dialog.getByRole('textbox').fill('Bonjour, je suis étudiante à Nantes.');
    const send = dialog.getByRole('button', { name: 'Envoyer ma candidature' });
    await expect(send).toBeInViewport({ ratio: 1 });
    await send.click();
    await expect(page).toHaveURL(/\/profile\?returnTo=/, SLOW);
    bio = true;
    await page.goto(`/properties/${HOME}`);
    await expect(dialog.getByRole('textbox')).toHaveValue('Bonjour, je suis étudiante à Nantes.', SLOW);
    await send.click();
    await expect(dialog).toHaveCount(0);
    expect(letters).toEqual(Array(2).fill('Bonjour, je suis étudiante à Nantes.'));
    await page.reload();
    await expect(page.getByRole('heading', { name: LISTING.title }).first()).toBeVisible(SLOW);
    await expect(dialog).toHaveCount(0);
});

test('refreshing the listing form keeps what was filled in, until "start over"', async ({ page }) => {
    await signIn(page, { role: 'landlord', available_roles: ['landlord'], bio: 'Je loue un studio.' });
    await page.goto('/properties/new');
    const title = page.getByPlaceholder(/Titre de l.annonce/);
    await title.fill('Studio près du canal', SLOW);
    await page.getByRole('button', { name: 'Continuer', exact: true }).click();
    await expect(page.getByText(/Étape 2 sur 8/)).toBeVisible();
    await page.locator('#city-input').fill('Nantes');
    await page.reload();
    await expect(page.getByText('Nous avons gardé ce que vous aviez rempli.')).toBeVisible(SLOW);
    await expect(page.locator('#city-input')).toHaveValue('Nantes');
    await page.getByRole('button', { name: 'Recommencer à zéro' }).click();
    await expect(page.getByText(/Étape 1 sur 8/)).toBeVisible(SLOW);
    await expect(title).toHaveValue('');
    await expect(page.getByText('Nous avons gardé')).toHaveCount(0);
});

test('a listing put back after a report can be published; refused papers say why', async ({ page }) => {
    await signIn(page, { role: 'landlord', available_roles: ['landlord'], bio: 'Je loue un studio.' });
    await page.route(/\/api\/v1\/properties(\?.*)?$/, r => r.fulfill({ json: [{ ...LISTING, landlord_id: 'test-user-id', status: 'inactive', ownership_verified: false }] }));
    let published = 0;
    await page.route(new RegExp(`/api/v1/properties/${HOME}/publish$`), r => { published += 1; return r.fulfill({ json: {} }); });
    await page.route(/\/verification\/property\/upload/, r => r.fulfill({ json: { property_control: false, address_match: false } }));
    await page.goto('/properties');
    await page.getByRole('button', { name: /Publier/ }).first().click(SLOW);
    await expect.poll(() => published).toBe(1);

    await page.getByRole('button', { name: /propriété|justificatif|papiers|Contrôler/i }).first().click();
    const form = page.locator('form').last();
    await form.locator('label:has(input[name="vu-document-type"])').first().click();
    await form.locator('input[type="file"]').first().setInputFiles({ name: 'taxe.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    for (const box of await form.locator('input[type="checkbox"]').all()) await box.check();
    await form.locator('button[type="submit"]').click();
    await expect(form.getByText(/ne permet pas de vous relier à ce logement/)).toBeVisible();
});
