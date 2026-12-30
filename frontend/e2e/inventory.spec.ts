import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const DETAILS = {
    visit_date: '2026-12-30', landlord_address: '3 quai de la Fosse, 44000 Nantes', representative: '', meters: [], no_meters: true,
    keys: [{ what: "Clé d'entrée", count: 2 }], remarks: '', tenant_new_address: '', entry_date: null,
};
const line = (id: string, name: string, more = {}) => ({ id, room: 'kitchen', name, condition: null, quantity: null, notes: '', photos: [], countable: false, entry: null, ...more });
const REPORT = {
    id: 'inv-1', type: 'move_in', status: 'draft', ready: false, signed_parties: [], completed_at: null, lease_id: 'bail-1', version: 1,
    your_party: 'tenant', address: '4 rue des Lilas, 44000 Nantes', names: { landlord: 'Priya Sharma', tenant: 'Arjun Mehta' },
    details: DETAILS, entry_details: null, items: [line('a', 'floor'), line('b', 'Hotte')],
    words: { kitchen: { fr: 'Cuisine', en: 'Kitchen' }, floor: { fr: 'Sol', en: 'Floor' } }, additions: [] as object[],
};
const PHOTO = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

type Answer = { status?: number; json?: unknown; body?: Buffer; contentType?: string };
async function open(page: Page, report: object, answers: Record<string, (body: never) => Answer> = {}, lang = 'fr', path = '/inventory/inv-1') {
    const calls: { what: string; body: never }[] = [];
    await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
    await mockAuthSession(page);
    await page.route(/\/api\/v1\/inventory\//, r => {
        const request = r.request();
        const what = `${request.method()} ${new URL(request.url()).pathname.replace('/api/v1/inventory', '')}`;
        const json = request.headers()['content-type']?.includes('json');
        const body = (json ? request.postDataJSON() : null) as never;
        if (request.method() !== 'GET') calls.push({ what, body });
        return r.fulfill(answers[what]?.(body) ?? (what === 'GET /inv-1' ? { json: report } : { json: { version: 2 } }));
    });
    await page.goto(path);
    return calls;
}

test('the form saves itself, and a photo waits for its line', async ({ page }) => {
    const calls = await open(page, REPORT, {
        'POST /inv-1/items/a/photos': () => ({ status: 201, json: { id: 'p1' } }),
        'GET /inv-1/photos/p1': () => ({ body: PHOTO, contentType: 'image/png' }),
    });
    await page.getByLabel('État : Cuisine, Sol').selectOption('fair', { timeout: 45_000 });
    await page.getByLabel('Remarque : Cuisine, Sol').fill('Rayure');
    await page.getByLabel('Ajouter des photos : Cuisine, Sol').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: PHOTO });
    await expect(page.getByRole('img', { name: 'Cuisine, Sol' })).toBeVisible();
    await expect(page.getByRole('status')).toHaveText('Tout est enregistré');
    expect(calls.map(c => c.what)).toEqual(['PUT /inv-1', 'POST /inv-1/items/a/photos']);
    const sent = calls[0].body as { version: number; items: object[] };
    expect(sent.version).toBe(1);
    expect(sent.items[0]).toEqual({ id: 'a', room: 'kitchen', name: 'floor', condition: 'fair', quantity: null, notes: 'Rayure' });
});

test('it says what is missing before signing', async ({ page }) => {
    await open(page, REPORT, {
        'POST /inv-1/finish': () => ({ status: 422, json: { detail: { code: 'inventory_incomplete', problems: ['conditions', 'keys'] } } }),
    }, 'en');
    await page.getByRole('button', { name: 'Prepare the document to sign' }).click({ timeout: 45_000 });
    const missing = page.getByRole('alert').filter({ hasText: 'Still missing' });
    await expect(missing).toContainText('the state of every line, room by room');
    await expect(missing).toContainText('the keys, with how many of each');
});

test('when the other person changed it first, their version is shown', async ({ page }) => {
    let changed = false;
    await open(page, REPORT, {
        'GET /inv-1': () => ({ json: changed ? { ...REPORT, version: 5, items: [line('a', 'floor', { condition: 'new' })] } : REPORT }),
        'PUT /inv-1': () => { changed = true; return { status: 409, json: { detail: 'inventory_changed' } }; },
    });
    await page.getByLabel('État : Cuisine, Sol').selectOption('poor', { timeout: 45_000 });
    await expect(page.getByText("L'autre personne vient de modifier")).toBeVisible();
    await expect(page.getByLabel('État : Cuisine, Sol')).toHaveValue('new');
});

test('nobody signs before opening the document', async ({ page }) => {
    const ready = { ...REPORT, ready: true };
    const calls = await open(page, ready, {
        'GET /inv-1/document.pdf': () => ({ body: Buffer.from('%PDF-1.4 x'), contentType: 'application/pdf' }),
        'POST /inv-1/sign-code': () => ({ json: { sent: true } }),
        'POST /inv-1/sign': () => ({ json: { ...ready, status: 'pending_landlord_sign', signed_parties: ['tenant'] } }),
    });
    await expect(page.getByRole('heading', { name: 'Relisez, puis signez' })).toBeVisible({ timeout: 45_000 });
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await page.getByRole('button', { name: 'Ouvrir le document (PDF)' }).click();
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: 'Recevoir un code par e-mail pour signer' }).click();
    await page.getByLabel('Code reçu par e-mail').fill('123456');
    await page.getByRole('button', { name: 'Signer', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Vous avez signé' })).toBeVisible();
    const [asked, signed] = calls.map(c => c.body as { document_hash: string; code?: string; consent?: boolean });
    expect(asked.document_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(signed).toEqual({ document_hash: asked.document_hash, code: '123456', consent: true });
});

test('once signed, the tenant can still ask to add a fault', async ({ page }) => {
    const done = { ...REPORT, status: 'completed', ready: true, signed_parties: ['landlord', 'tenant'], completed_at: '2026-12-30T10:00:00Z' };
    const asked = { id: 'x', text: 'Le robinet fuit', heating: false, asked_at: '2026-12-31T10:00:00Z', accepted: false, reason: 'Réparé' };
    await open(page, done, { 'POST /inv-1/additions': () => ({ status: 201, json: { ...done, additions: [asked] } }) });
    await expect(page.getByText("jusqu'au 9 janvier 2027")).toBeVisible({ timeout: 45_000 });
    await page.getByLabel('Que faut-il ajouter ?').fill('Le robinet fuit');
    await page.getByRole('button', { name: "Demander l'ajout" }).click();
    await expect(page.getByText('Refusé par le propriétaire')).toBeVisible();
    await expect(page.getByText('commission départementale de conciliation')).toBeVisible();
});

test('leaving while the move-in is unsigned says so, and leaves a way forward', async ({ page }) => {
    const moveIn = { id: 'inv-1', type: 'move_in', status: 'draft', ready: false, signed_parties: [], completed_at: null };
    const calls = await open(page, { ...REPORT, id: 'inv-2', type: 'move_out' }, {
        'GET /lease/bail-1': () => ({ json: { address: REPORT.address, lease_signed: true, inventories: [moveIn] } }),
        'POST /': (body: { without_move_in: boolean }) => body.without_move_in
            ? { status: 201, json: { id: 'inv-1' } } : { status: 409, json: { detail: 'inventory_move_in_open' } },
    }, 'fr', '/leases/bail-1/inventory');
    await page.getByRole('button', { name: "Commencer l'état des lieux de sortie" }).click({ timeout: 45_000 });
    const notice = page.getByRole('alert').filter({ hasText: "n'est pas encore signé" });
    await expect(notice.getByRole('link', { name: "Ouvrir l'état des lieux d'entrée" })).toHaveAttribute('href', '/inventory/inv-1');
    await notice.getByRole('button', { name: 'Continuer sans lui' }).click();
    await expect(page.getByRole('heading', { name: 'État des lieux de sortie' })).toBeVisible();
    expect(calls.map(c => (c.body as { without_move_in: boolean }).without_move_in)).toEqual([false, true]);
});

test('the help page answers and gives a real address, with no promised advisor', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await page.goto('/support');
    await page.getByText('Dois-je payer avant de visiter ?').click({ timeout: 45_000 });
    await expect(page.getByText(/Ne versez ni dépôt de garantie/)).toBeVisible();
    await expect(page.locator('main').getByRole('link', { name: 'contact@roomivo.eu' })).toHaveAttribute('href', /^mailto:contact@roomivo\.eu/);
    await expect(page.getByText(/conseiller|advisor/i)).toHaveCount(0);
});
