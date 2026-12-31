import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const BIO = 'Propriétaire à Nantes depuis dix ans, je loue un studio à des étudiants.';

async function open(page: Page, user: Record<string, unknown> = {}, places: Record<string, unknown> = {}) {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: 'landlord', available_roles: ['landlord'], bio: BIO, ...user });
    await page.route(/photon\.komoot\.io/, route => route.fulfill({ json: { features: [] } }));
    const asked: Record<string, string>[] = [];
    await page.route('**/location/enrich', route => {
        asked.push(route.request().postDataJSON());
        return route.fulfill({
            json: { latitude: 47.21, longitude: -1.55, places_available: true, public_transport: [], nearby_landmarks: [], ...places },
        });
    });
    await page.goto('/properties/new');
    await expect(page.getByText('Étape 1 sur 8 : Logement')).toBeVisible({ timeout: 45_000 });
    return asked;
}

const next = (page: Page) => page.getByRole('button', { name: 'Continuer', exact: true }).click();

async function describeHome(page: Page) {
    await page.getByPlaceholder(/Titre de l.annonce/).fill('Studio près du canal');
    await page.getByRole('button', { name: 'Studio', exact: true }).click();
    await next(page);
}

async function giveAddress(page: Page) {
    await page.locator('#address-autocomplete-input').fill('12 rue des Essais');
    await page.locator('#city-input').fill('Nantes');
    await page.locator('#zip-input').fill('44000');
}

async function giveDetails(page: Page) {
    await page.getByLabel('Surface habitable (m²)').fill('21.5');
    await page.getByRole('button', { name: 'Classe C', exact: true }).click();
    await page.getByLabel(/Valeur DPE/).fill('150');
    await page.getByLabel(/Valeur GES/).fill('25');
}

test.describe('Listing form', () => {
    test.use({ reducedMotion: 'reduce' });

    test('a title the server would refuse is stopped on the first step', async ({ page }) => {
        await open(page);
        await page.getByPlaceholder(/Titre de l.annonce/).fill('Studio');
        await next(page);
        await expect(page.getByText(/au moins 10 caractères/).first()).toBeVisible();
        await expect(page.getByText(/Étape 1 sur 8/)).toBeVisible();
    });

    test('the steps work in a browser whose scrollTo returns a promise', async ({ page }) => {
        // Chrome 158 does. An effect that returned it crashed the page at every step.
        await page.addInitScript(() => {
            const scrollTo = window.scrollTo.bind(window) as (x: number, y: number) => void;
            window.scrollTo = ((x: number, y: number) => { scrollTo(x, y); return Promise.resolve(); }) as unknown as typeof window.scrollTo;
        });
        await open(page);
        await page.getByPlaceholder(/Titre de l.annonce/).fill('Studio meublé calme');
        await next(page);
        await expect(page.locator('#city-input')).toBeVisible();
        await expect(page.getByText('Une erreur est survenue')).toHaveCount(0);
    });

    test('the short bio is asked for at the start, only when it is missing', async ({ page }) => {
        await open(page, { bio: null });
        const link = page.getByRole('link', { name: 'Me présenter' });
        await expect(link).toHaveAttribute('href', '/profile?returnTo=%2Fproperties%2Fnew');
    });

    test('nothing is said about the bio when there is one', async ({ page }) => {
        await open(page);
        await expect(page.getByRole('link', { name: 'Me présenter' })).toHaveCount(0);
    });

    test('nothing is filled in for the landlord, and a mistyped surface is stopped', async ({ page }) => {
        await open(page);
        await describeHome(page);
        await giveAddress(page);
        await next(page);
        await expect(page.getByText('Étape 3 sur 8 : Détails')).toBeVisible();

        const surface = page.getByLabel('Surface habitable (m²)');
        await expect(surface).toHaveValue('');
        await giveDetails(page);
        await surface.fill('3020');
        await next(page);
        await expect(page.getByText(/entre 1 et 1 000 m²/).first()).toBeVisible();
        await expect(page.getByText(/Étape 3 sur 8/)).toBeVisible();
    });

    test('each step says its name, starts at the top and speaks French', async ({ page }) => {
        await page.setViewportSize({ width: 1280, height: 500 });
        let saved: Record<string, unknown> = {};
        await page.route(/\/properties(\/home-1.*)?$/, route => {
            if (route.request().resourceType() === 'document') return route.continue();
            if (route.request().url().endsWith('/media-session')) {
                return route.fulfill({ json: { id: 's', verification_code: 'CODE-1', expires_at: '2030-01-01T00:00:00' } });
            }
            if (route.request().method() === 'POST') saved = route.request().postDataJSON();
            return route.fulfill({ status: 201, json: { id: 'home-1', photos: [] } });
        });
        await open(page);
        const main = page.locator('body');
        await expect(main).not.toContainText(/\/\/|\bapartment\b|\bhouse\b|\broom\b/i);
        await describeHome(page);
        await expect(page.getByText('Étape 2 sur 8 : Localisation')).toBeVisible();
        await expect(page.locator('#address-autocomplete-input')).toHaveAttribute('placeholder', /adresse/i);
        await giveAddress(page);
        await next(page);

        await expect(page.getByText('Étape 3 sur 8 : Détails')).toBeVisible();
        await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
        await expect(main).not.toContainText(/Ground Floor/i);
        await expect(page.getByRole('button', { name: 'Diminuer : Chambres' })).toBeVisible();
        await giveDetails(page);
        await next(page);

        await expect(page.getByText('Étape 4 sur 8 : Capacité')).toBeVisible();
        await expect(main).not.toContainText(/Private|Common|None|Municipality|Surface séjour/i);
        await page.getByRole('button', { name: 'Cuisine : Partagée' }).click();
        await next(page);

        await expect(page.getByText('Étape 5 sur 8 : Loyer')).toBeVisible();
        await expect(main).not.toContainText(/Financial Breakdown|ELAN Law|conforme à la loi ELAN/i);
        const rent = page.getByLabel('Loyer de base mensuel');
        await expect(rent).toHaveValue('');
        await rent.fill('1540');
        await expect(page.getByRole('button', { name: /1 mois hors charges \(1\s540\s€\)/ })).toBeVisible();
        await next(page);
        await expect(page.getByText('Étape 6 sur 8 : Équipements')).toBeVisible();
        await next(page);

        await expect(page.getByText('Étape 7 sur 8 : Description')).toBeVisible();
        await page.locator('textarea').fill('Studio calme.');
        await page.getByRole('button', { name: 'Anglais' }).click();
        await next(page);

        await expect(page.getByText('Étape 8 sur 8 : Récapitulatif')).toBeVisible();
        await expect(page.getByText('21,5 m²')).toBeVisible();
        await page.locator('#declaration-checkbox').check({ force: true });
        await page.getByRole('button', { name: "Créer l'annonce" }).click();

        await expect(page.getByText('Brouillon créé')).toBeVisible();
        await expect(main).not.toContainText(/sur 8|Captured Media|\bLive\b/);
        // The text typed under the other language tab is not lost, and nothing is made up.
        expect(saved).toMatchObject({ description: 'Studio calme.', size_sqm: 21.5, bedrooms: 0, kitchen_type: 'Municipality' });
        expect(saved.living_room_type).toBeUndefined();
    });

    test('a silent map service is said plainly, and the button asks again', async ({ page }) => {
        const asked = await open(page, {}, { places_available: false });
        await describeHome(page);
        await giveAddress(page);
        await page.getByRole('button', { name: /transports et lieux à proximité/ }).click();
        await expect(page.getByText(/service de cartes ne répond pas/).first()).toBeVisible();
        expect(asked[0]).toMatchObject({ address: '12 rue des Essais', postal_code: '44000' });
        // Already looked up for this address: moving on doesn't wait for it again.
        await next(page);
        await expect(page.getByText(/Étape 3 sur 8/)).toBeVisible();
        expect(asked).toHaveLength(1);
    });

    test('on a phone, no step runs off the side of the screen', async ({ page }) => {
        await page.setViewportSize({ width: 360, height: 740 });
        await open(page);
        const fits = () => expect(page.evaluate(() => [...document.querySelectorAll('main button, main input, main select')]
            .filter(e => e.getClientRects().length && e.getBoundingClientRect().right > window.innerWidth)
            .map(e => e.getAttribute('aria-label') ?? e.textContent))).resolves.toEqual([]);
        await page.getByPlaceholder(/Titre de l.annonce/).fill('Appartement près du canal');
        await fits();
        await next(page);
        await giveAddress(page);
        await next(page);
        await expect(page.getByText(/Étape 3 sur 8/)).toBeVisible();
        await fits();
        await giveDetails(page);
        await next(page);
        await expect(page.getByText('Chambre 1')).toBeVisible();
        await fits();
        await next(page);
        await expect(page.getByText(/Étape 5 sur 8/)).toBeVisible();
        await fits();
    });
});
