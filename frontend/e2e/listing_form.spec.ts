import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const BIO = 'Propriétaire à Nantes depuis dix ans, je loue un studio à des étudiants.';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const PHONE = { width: 360, height: 740 };

/** A pretend server that keeps one home, as the real one does. */
async function open(page: Page, { user = {}, home = {}, path = '/properties/new' }: { user?: object; home?: object; path?: string } = {}) {
    const server = { home: { id: 'home-1', status: 'draft', photos: [] as any[], ...home } as any, calls: [] as string[], uploads: [] as string[] };
    await page.addInitScript(() => { localStorage.setItem('app-language', localStorage.getItem('app-language') ?? 'fr'); localStorage.setItem('cookie-consent', 'true'); });
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], bio: BIO, identity_verified: true, ...user });
    await page.route(/\/home-owners/, r => r.fulfill({ json: { owner: null } }));
    await page.route(/photon\.komoot\.io/, r => r.fulfill({ json: { features: [] } }));
    await page.route('**/location/enrich', r => r.fulfill({ json: { latitude: 47.21, longitude: -1.55, places_available: true, public_transport: ['Tram 1'], nearby_landmarks: [] } }));
    await page.route(/\/api\/v1\/properties(\/|$)/, async r => {
        const request = r.request(), url = new URL(request.url()).pathname.replace('/api/v1/properties', '');
        if (request.method() !== 'GET') server.calls.push(`${request.method()} ${url}`);
        if (url === '/generate-description') return r.fulfill({ json: { description: 'Studio au calme, près du tram.' } });
        if (url === '/media/upload') {
            const sent = request.postDataBuffer()!.toString('latin1');
            const { room_index, media_type } = JSON.parse(/name="metadata"\r\n\r\n(.*?)\r\n/s.exec(sent)![1]);
            server.uploads.push(sent);
            server.home.photos.push({ url: `https://media.test/${server.home.photos.length}.jpg`, room_index, media_type });
            return r.fulfill({ json: {} });
        }
        if (url.endsWith('/media-session')) return r.fulfill({ json: { id: 's', verification_code: 'CODE-1', expires_at: '2030-01-01T00:00:00' } });
        if (url.endsWith('/publish')) server.home.status = 'active';
        else if (request.method() !== 'GET') Object.assign(server.home, request.postDataJSON());
        return r.fulfill({ json: server.home });
    });
    await page.goto(path);
    await expect(page.getByRole('heading', { name: 'Créer une annonce' })).toBeVisible({ timeout: 45_000 });
    return server;
}

const next = (page: Page) => page.getByRole('button', { name: 'Continuer', exact: true }).click();
const step = (page: Page, name: string) => expect(page.locator('[aria-current="step"]')).toHaveText(name);
const answer = (page: Page, question: string | RegExp, reply: string) => page.getByRole('group', { name: question }).getByRole('button', { name: reply, exact: true }).click();
const addPhoto = (page: Page, button: string) => page.getByLabel(button).setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: PNG });

async function describeHome(page: Page, type = 'Studio') {
    await page.locator('#address-autocomplete-input').fill('12 rue des Essais');
    await page.locator('#zip-input').fill('44000');
    await page.locator('#city-input').fill('Nantes');
    await answer(page, 'Que louez-vous ?', type);
    await page.getByLabel('Surface habitable').fill('21.5');
    await answer(page, 'Est-il meublé ?', 'Oui');
    await answer(page, 'À qui appartient le logement ?', 'À moi');
}

async function giveRent(page: Page) {
    await page.getByLabel(/^Loyer mensuel/).fill('540');
    await answer(page, /Les charges sont-elles comprises/, 'Non');
}

async function giveEnergy(page: Page) {
    await page.getByRole('button', { name: /saisir les valeurs moi-même/ }).click();
    await page.getByRole('button', { name: 'Classe C', exact: true }).click();
    await page.getByLabel(/Valeur DPE/).fill('150');
    await page.getByLabel(/Valeur GES/).fill('25');
}

test('a studio is posted from a phone, from the address to the published listing', async ({ page }) => {
    await page.setViewportSize(PHONE);
    const server = await open(page);
    const fits = () => expect(page.evaluate(() => [...document.querySelectorAll('main button, main input, main textarea')]
        .filter(e => e.getClientRects().length && !e.classList.contains('sr-only') && e.getBoundingClientRect().right > window.innerWidth)
        .map(e => e.getAttribute('aria-label') ?? e.textContent))).resolves.toEqual([]);
    await describeHome(page);
    await fits();
    await next(page);
    await step(page, 'Loyer');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await giveRent(page);
    await page.getByLabel(/Charges/).first().fill('40');
    await page.getByRole('button', { name: 'Retour', exact: true }).click();
    await expect(page.getByLabel('Surface habitable')).toHaveValue('21.5');
    await next(page);
    await expect(page.getByText(/Le locataire paie 580\s€ par mois, dont 540\s€/)).toBeVisible();
    await fits();
    await next(page);
    await step(page, 'Photos');
    expect(server.home).toMatchObject({ title: 'Studio meublé de 21,5 m² à Nantes', size_sqm: 21.5, bedrooms: 0, monthly_rent: 540, public_transport: ['Tram 1'] });
    await addPhoto(page, 'Ajouter des photos ou une vidéo');
    await expect(page.getByRole('button', { name: /Retirer la photo/ })).toBeVisible();
    expect(server.uploads[0]).not.toContain('latitude'); // the file says nothing about where it was taken
    await fits();
    await next(page);
    await step(page, 'Publier');
    await expect(page.getByLabel('Description')).toHaveValue('Studio au calme, près du tram.');
    await giveEnergy(page);
    await expect(page.getByRole('checkbox').first()).not.toBeChecked();
    await page.getByRole('checkbox', { name: /exactes/ }).check();
    await fits();
    await page.getByRole('button', { name: /Publier l.annonce/ }).click();
    await expect(page).toHaveURL(/\/properties\/home-1$/, { timeout: 45_000 });
    expect(server.home).toMatchObject({ status: 'active', dpe_rating: 'C', dpe_value: 150, description: 'Studio au calme, près du tram.' });
    expect(server.calls.filter(c => c === 'POST ')).toHaveLength(1);
});

test('nothing is assumed for the landlord, and what is missing is said', async ({ page }) => {
    const server = await open(page, { user: { bio: null } });
    await expect(page.getByLabel('Surface habitable')).toHaveValue('');
    await next(page);
    await expect(page.getByText(/Renseignez l'adresse/)).toBeVisible();
    await page.locator('#address-autocomplete-input').fill('12 rue des Essais');
    await page.locator('#zip-input').fill('44000');
    await page.locator('#city-input').fill('Nantes');
    await page.getByLabel('Surface habitable').fill('3020');
    await next(page);
    await expect(page.getByText(/entre 1 et 1\s000 m²/)).toBeVisible();
    await page.getByLabel('Surface habitable').fill('30');
    await next(page);
    await expect(page.getByText('Indiquez si le logement est meublé.')).toBeVisible();
    await answer(page, 'Est-il meublé ?', 'Non');
    await next(page);
    await expect(page.getByText('Indiquez à qui appartient le logement.')).toBeVisible();
    await answer(page, 'À qui appartient le logement ?', 'À moi');
    await next(page);
    await page.getByLabel(/^Loyer mensuel/).fill('500');
    await next(page);
    await expect(page.getByText('Indiquez si les charges sont comprises dans le loyer.')).toBeVisible();
    await answer(page, /Les charges sont-elles comprises/, 'Non');
    await page.getByLabel(/Dépôt de garantie/).fill('501');
    await next(page);
    await expect(page.getByText(/ne peut pas dépasser 1 mois/).first()).toBeVisible();
    await page.getByLabel(/Dépôt de garantie/).fill('500');
    await next(page);
    await step(page, 'Photos');
    await next(page);
    await page.getByRole('button', { name: /Publier l.annonce/ }).click();
    const list = page.getByRole('alert').filter({ hasText: 'Il reste à faire avant de publier' });
    for (const item of ['Ajouter une photo', 'diagnostic énergétique', 'quelques mots sur vous', 'informations sont exactes'])
        await expect(list).toContainText(item);
    expect(server.calls.some(c => c.endsWith('/publish'))).toBe(false);
    await list.getByRole('button', { name: /Ajouter une photo/ }).click();
    await step(page, 'Photos');
});

test('a home let by the room asks about each room, and wants a photo of the free ones only', async ({ page }) => {
    const server = await open(page);
    await describeHome(page, 'Appartement');
    await page.getByRole('button', { name: 'Augmenter : Chambres' }).click();
    await page.getByLabel('Surface habitable').fill('60');
    await answer(page, /à la chambre/, 'Oui');
    await next(page);
    await giveRent(page);
    await answer(page, /^Chambre 2 : /, 'Occupée');
    await page.getByLabel(/^Chambre 1 : Surface/).fill('11');
    await next(page);
    await step(page, 'Photos');
    await expect(page.getByLabel('Chambre 2', { exact: true })).toHaveCount(0);
    await addPhoto(page, 'Chambre 1');
    await expect(page.getByRole('button', { name: /Retirer la photo/ })).toBeVisible();
    expect(server.home).toMatchObject({ is_colocation: true, room_details: [{ surface: 11 }, { status: 'occupied' }], photos: [{ room_index: 0 }] });
    await next(page);
    await page.getByRole('button', { name: /Publier l.annonce/ }).click();
    await expect(page.getByRole('alert').filter({ hasText: 'Il reste à faire' })).not.toContainText('photo');
});

test('a draft is finished on another device, without losing what the edit page added', async ({ page }) => {
    const server = await open(page, {
        path: '/properties/new?draft=home-1', user: { identity_verified: false },
        home: {
            title: 'Studio près du canal', property_type: 'studio', address_line1: '12 rue des Essais', city: 'Nantes', postal_code: '44000', country: 'France',
            size_sqm: '21.50', bedrooms: 0, monthly_rent: '540.00', charges: null, charges_included: false, furnished: true, room_details: [], amenities: ['balcony'],
            description: 'Écrit à la main.', photos: [{ url: 'https://media.test/0.jpg', media_type: 'photo' }],
        },
    });
    await step(page, 'Publier');
    await expect(page.getByLabel("Titre de l'annonce")).toHaveValue('Studio près du canal');
    await expect(page.getByLabel('Description')).toHaveValue('Écrit à la main.');
    await giveEnergy(page);
    await page.getByRole('checkbox', { name: /exactes/ }).check();
    await page.getByRole('button', { name: 'Enregistrer et faire contrôler mon identité' }).click();
    await expect(page).toHaveURL(/\/verification/, { timeout: 45_000 });
    expect(server.home).toMatchObject({ monthly_rent: 540, amenities: ['balcony'], dpe_rating: 'C', status: 'draft' });
    expect(server.calls.some(c => c.endsWith('/publish'))).toBe(false);
});

test('the certificate number fills the figures in, and is kept with the home', async ({ page }) => {
    await open(page, { path: '/properties/new?draft=home-1', home: { title: 'Studio près du canal', bedrooms: 0, size_sqm: '20', monthly_rent: '500', room_details: [], description: 'Calme.', photos: [{ url: 'https://media.test/0.jpg' }] } });
    const kept: string[] = [];
    let known = false;
    await page.route('**/location/energy-certificate/*', r => r.fulfill(known
        ? { json: { number: '2611E0031228S', dpe_rating: 'C', dpe_value: 139, ges_rating: 'A', ges_value: 6, address: '12 rue des Essais 44000 Nantes', expired: false } }
        : { status: 404, json: { detail: 'energy_not_found' } }));
    await page.route('**/verification/property/*/dpe', r => { kept.push(r.request().postData() ?? ''); return r.fulfill({ json: {} }); });
    await page.getByLabel('Numéro du DPE').fill('2611E0031228S');
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page.getByText(/Aucun diagnostic ne porte ce numéro/)).toBeVisible();
    known = true;
    await page.getByRole('button', { name: 'Rechercher' }).click();
    await expect(page.getByRole('button', { name: 'Classe C', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByLabel(/Valeur DPE/)).toHaveValue('139');
    await page.getByRole('button', { name: 'Enregistrer et finir plus tard' }).click();
    await expect.poll(() => kept.length).toBe(1);
    expect(kept[0]).toContain('2611E0031228S');
});

test('the form reads in English, and works where scrollTo returns a promise', async ({ page }) => {
    // Chrome 158 does. An effect that returned it crashed the page at every step.
    await page.addInitScript(() => {
        const scrollTo = window.scrollTo.bind(window) as (x: number, y: number) => void;
        window.scrollTo = ((x: number, y: number) => { scrollTo(x, y); return Promise.resolve(); }) as unknown as typeof window.scrollTo;
    });
    await open(page);
    await page.evaluate(() => localStorage.setItem('app-language', 'en'));
    await page.reload();
    await expect(page.getByText('What are you letting?')).toBeVisible({ timeout: 45_000 });
    await expect(page.locator('main').last()).not.toContainText(/properties\.new|Logement|Loyer/);
});

test('a crafted draft link reaches nothing but a home', async ({ page }) => {
    const asked: string[] = [];
    page.on('request', request => { if (request.url().includes('/api/v1/')) asked.push(request.url()); });
    await open(page, { path: '/properties/new?draft=..%2Fauth%2Fsessions' });
    await step(page, 'Logement');
    expect(asked.filter(url => /auth\/sessions|media-session/.test(url))).toEqual([]);
});

test('a pasted ad fills the form in, and only what it says', async ({ page }) => {
    await page.setViewportSize(PHONE);
    const server = await open(page);
    await page.getByText('Vous avez déjà une annonce ?').click();
    await page.getByLabel('Le texte de votre propre annonce').fill('Bonjour');
    await page.getByRole('button', { name: 'Remplir le formulaire' }).click();
    await expect(page.getByText(/rien pu lire dans ce texte/)).toBeVisible();
    await page.getByLabel('Le texte de votre propre annonce').fill('');
    // As a real paste: no button to press.
    await page.getByLabel('Le texte de votre propre annonce').evaluate((box) => {
        const clipboardData = new DataTransfer();
        clipboardData.setData('text/plain', 'Studio meublé de 21,5 m²\n44000 Nantes\nLoyer 540 € HC + 40 € de charges, caution 540 €\nAppelez-moi au 06 12 34 56 78.');
        box.dispatchEvent(new ClipboardEvent('paste', { clipboardData, bubbles: true, cancelable: true }));
    });
    const summary = page.getByRole('status').filter({ hasText: 'Repris de votre annonce' });
    await expect(summary).toContainText(/540\s€/);
    await expect(summary).toContainText('numéros de téléphone');
    await expect(page.getByLabel('Surface habitable')).toHaveValue('21.5');
    await expect(page.locator('#city-input')).toHaveValue('Nantes');
    await page.locator('#address-autocomplete-input').fill('12 rue des Essais');
    await answer(page, 'À qui appartient le logement ?', 'À moi');
    await next(page);
    await expect(page.getByText(/Le locataire paie 580\s€ par mois/)).toBeVisible();
    await answer(page, 'Quand le dépôt de garantie est-il versé ?', 'À la remise des clés');
    await next(page);
    await step(page, 'Photos');
    expect(server.home).toMatchObject({ property_type: 'studio', furnished: true, monthly_rent: 540, charges: 40, charges_included: false, deposit: 540, deposit_due: 'keys' });
    expect(server.home.description).not.toMatch(/06 12|Appelez/);
});
