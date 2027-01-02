import { test, expect } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const LEASES = [
    { id: 'l1', landlord_id: 'priya', tenant_id: 'test-user-id', start_date: '2027-01-02' },
    { id: 'l2', landlord_id: 'test-user-id', tenant_id: 'arjun', start_date: '2027-02-01' },
];

for (const [lease, told, advice] of [['l1', 'priya', 1], ['l2', 'arjun', 0]] as const) {
    test(`a problem on lease ${lease} is sent with its video to ${told}`, async ({ page }) => {
        await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
        await mockAuthSession(page, { role: 'tenant', available_roles: ['tenant', 'landlord'] });
        await page.route('**/api/v1/leases/**', r => r.fulfill({ json: LEASES }));
        await page.route('**/api/v1/media/upload**', r => r.fulfill({ json: { url: 'https://files.test/fuite.mp4', key: 'k' } }));
        let sent: Record<string, unknown> = {};
        await page.route('**/api/v1/disputes**', r => {
            if (r.request().method() === 'POST') sent = r.request().postDataJSON();
            return r.fulfill({ json: [] });
        });
        // The old address of the form still works, with the lease already chosen.
        await page.goto(`/leases/${lease}/incident`);
        await expect(page.locator('select').first()).toHaveValue(lease, { timeout: 45_000 });
        await expect(page.getByText('Signalez vite pour vous protéger')).toHaveCount(advice);
        await page.locator('select').nth(1).selectOption('damage');
        await page.locator('input[type="text"]').fill('Fuite sous évier');
        await page.locator('textarea').fill('De l’eau coule depuis ce matin.');
        await page.locator('input[type="file"]').setInputFiles([
            { name: 'fuite.mp4', mimeType: 'video/mp4', buffer: Buffer.from('video') },
            { name: 'note.txt', mimeType: 'text/plain', buffer: Buffer.from('texte') },
        ]);
        await expect(page.getByText(/Non ajoutés\s: note\.txt/)).toBeVisible();
        await page.getByRole('button', { name: 'Envoyer le signalement' }).click();
        await expect.poll(() => sent).toMatchObject({ lease_id: lease, accused_id: told, category: 'damage', evidence_urls: ['https://files.test/fuite.mp4'] });
    });
}
