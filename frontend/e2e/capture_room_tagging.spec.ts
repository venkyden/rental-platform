import { test, expect, type Page } from '@playwright/test';

/**
 * The phone's photo page. Every photo belongs to a part of the home chosen before the camera
 * opens (the listing needs one of each bedroom to let), comes with advice for that part, and
 * can be taken again or dropped before it is sent.
 */

const SESSION = {
    target_address: '10 Rue de Rivoli, 75001 Paris',
    target_latitude: 48.8566,
    target_longitude: 2.3522,
    gps_radius_meters: 500,
    location_verified: false,
    expires_at: '2099-01-01T00:00:00Z',
    rooms: [{ index: 0, surface: 12 }, { index: 1, surface: 9 }] as { index: number; surface: number }[] | null,
    has_video: false,
    photos: {} as Record<string, number>,
};
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const photo = (name: string) => ({ name, mimeType: 'image/png', buffer: PNG });
const FILM = { name: 'tour.mp4', mimeType: 'video/mp4', buffer: Buffer.from('film') };

async function open(page: Page, session: Partial<typeof SESSION> = {}, language = 'en') {
    const sent: { url: string; body: string }[] = [];
    await page.addInitScript((lang) => localStorage.setItem('app-language', lang), language);
    await page.route('**/properties/media-sessions/**', (route) => route.fulfill({ json: { ...SESSION, ...session } }));
    await page.route('**/properties/media/upload**', (route) => {
        sent.push({ url: route.request().url(), body: route.request().postDataBuffer()?.toString('latin1') ?? '' });
        return route.fulfill({ json: { gps_verified: false } });
    });
    await page.goto('/capture/test-code-wp5');
    return sent;
}

const space = (page: Page, name: RegExp) => page.getByTestId('photo-spaces').getByRole('button', { name });
const camera = (page: Page) => page.locator('input[accept="image/*"]');

test('each part of the home is its own choice, and says whether it has a photo', async ({ page }) => {
    await open(page, { photos: { kitchen: 2 } });
    await expect(page.getByTestId('photo-spaces').getByRole('button')).toHaveText([
        /Bedroom 1.*Needed to publish/, /Bedroom 2.*Needed to publish/, /Kitchen.*2 photos/, /Bathroom.*No photo yet/,
        /Living room/, /Hall, balcony/, /Video tour/,
    ]);
    await expect(page.getByTestId('tips-before').getByRole('listitem')).toHaveCount(3);
});

test('a room shows how to photograph it, then the next one is offered', async ({ page }) => {
    const sent = await open(page);
    await space(page, /Bedroom 1/).click();
    await expect(page.getByRole('heading', { name: /Bedroom 1.*12 m²/ })).toBeVisible();
    await expect(page.getByTestId('tips-bedroom')).toContainText('bed and the window');
    await expect(page.getByText('Stand in the corner opposite the window')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Take the photo' })).toBeVisible();

    await camera(page).setInputFiles(photo('a.png'));
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText('Photos still needed to publish: Bedroom 2.')).toBeVisible();
    expect(sent[0].body).toContain('"room_index":0');

    await page.getByRole('button', { name: 'Next: Bedroom 2' }).click();
    await camera(page).setInputFiles(photo('b.png'));
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.getByRole('button', { name: 'Next: Kitchen' }).click();
    await expect(page.getByText('Stand in the doorway')).toBeVisible();
    await camera(page).setInputFiles(photo('c.png'));
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText('You have the photos needed to publish.')).toBeVisible();
    expect(sent[2].body).toContain('"room_index":null,"room_label":"kitchen"');

    await page.getByRole('button', { name: 'All rooms' }).click();
    await expect(space(page, /Kitchen/)).toContainText('1 photo');
});

test('a photo can be taken again or dropped before it is sent', async ({ page }) => {
    const sent = await open(page);
    await space(page, /Kitchen/).click();
    await camera(page).setInputFiles([photo('a.png'), photo('b.png')]);
    const shots = page.getByRole('img', { name: /^Photo/ });
    await expect(shots).toHaveCount(2);
    const before = await shots.evaluateAll((all) => all.map((img) => (img as HTMLImageElement).src));

    const chooser = page.waitForEvent('filechooser');
    await page.getByRole('button', { name: 'Retake: Photo 1' }).click();
    await (await chooser).setFiles(photo('better.png'));
    await expect(shots.first()).not.toHaveAttribute('src', before[0]);
    await expect(shots).toHaveCount(2);
    await expect(shots.nth(1)).toHaveAttribute('src', before[1]);

    await page.getByRole('button', { name: 'Remove: Photo 2' }).click();
    await expect(shots).toHaveCount(1);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Added to your listing' })).toBeVisible();
    expect(sent).toHaveLength(1);
    expect(sent[0].body).toContain('better');

    await page.getByRole('button', { name: 'All rooms' }).click();
    await space(page, /Kitchen/).click();
    await camera(page).setInputFiles(photo('d.png'));
    await page.getByRole('button', { name: 'Remove: Photo 1' }).click();
    await expect(page.getByTestId('tips-kitchen')).toBeVisible(); // nothing left to check: back to the advice
});

test('a studio has a main room and asks for one photo in all', async ({ page }) => {
    await open(page, { rooms: null });
    await expect(space(page, /Main room/)).toContainText('Needed to publish');
    await expect(space(page, /Bedroom/)).toHaveCount(0);
    await space(page, /Kitchen/).click();
    await camera(page).setInputFiles(photo('a.png'));
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText('You have the photos needed to publish.')).toBeVisible();
});

test('one video is enough: it is sent once, privately, and a second is not offered', async ({ page }) => {
    const sent = await open(page);
    await space(page, /Video tour/).click();
    await expect(page.getByTestId('tips-video')).toContainText('front door');
    await page.locator('input[accept="video/*"]').setInputFiles(FILM);
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await page.getByRole('button', { name: 'All rooms' }).click();
    await expect(space(page, /Video added/)).toBeDisabled();
    expect(sent).toHaveLength(1);
    expect(sent[0].url).not.toContain('?'); // the position and the code stay out of the address
    expect(sent[0].body).toContain('"room_index":null,"room_label":null');
});

test('a refused file is not sent again and again, and stays on screen', async ({ page }) => {
    await open(page);
    let tries = 0;
    await page.route('**/properties/media/upload**', (route) => {
        tries += 1;
        return route.fulfill({ status: 400, json: { detail: 'Verification code has expired' } });
    });
    await space(page, /Kitchen/).click();
    await camera(page).setInputFiles(photo('a.png'));
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByText('This link has expired. Ask for a new one from your listing.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retake: Photo 1' })).toBeVisible();
    await page.waitForTimeout(3000);
    expect(tries).toBe(1);
});

test('without a connection the photo waits on the phone, and is not offered for sending twice', async ({ page }) => {
    await open(page);
    await page.route('**/properties/media/upload**', (route) => route.abort('internetdisconnected'));
    await space(page, /Kitchen/).click();
    await camera(page).setInputFiles(photo('a.png'));
    await page.getByRole('button', { name: 'Send', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Kept on this phone' })).toBeVisible();
    await expect(page.getByText('1 waiting')).toBeVisible();
});

test('the advice is in French too', async ({ page }) => {
    await open(page, {}, 'fr');
    await space(page, /Salle de bain/).click();
    await expect(page.getByTestId('tips-bathroom')).toContainText('miroir');
    await expect(page.getByRole('button', { name: 'Prendre la photo' })).toBeVisible();
});
