import { test, expect } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: 'tenant', available_roles: ['tenant'] });
});

for (const [path, title] of [
    ['/leases', 'Mes baux'],
    ['/leases/l1/sign', 'Signature électronique'],
    ['/leases/l1/incident', 'Signaler un incident'],
    ['/notifications', 'Notifications'],
]) {
    test(`${path} keeps its own title once the page has started`, async ({ page }) => {
        await page.route('**/api/v1/**', r => r.request().url().includes('/auth/') ? r.fallback() : r.fulfill({ json: [] }));
        await page.goto(path);
        await expect(page).toHaveTitle(`${title} | Roomivo`, { timeout: 45_000 });
        await page.waitForTimeout(1_000);
        await expect(page).toHaveTitle(`${title} | Roomivo`);
    });
}

for (const [path, call] of [
    ['/leases', '/api/v1/leases/'],
    ['/notifications', '/api/v1/notifications?'],
    ['/disputes/new', '/api/v1/leases/'],
]) {
    test(`${path} does not ask again and again when the server fails`, async ({ page }) => {
        let asked = 0;
        await page.route('**/api/v1/**', r => {
            if (r.request().url().includes('/auth/')) return r.fallback();
            if (r.request().url().includes(call)) asked += 1;
            return r.fulfill({ status: 500, json: { detail: 'down' } });
        });
        await page.goto(path);
        await expect.poll(() => asked, { timeout: 45_000 }).toBeGreaterThan(0);
        await page.waitForTimeout(1_500);
        expect(asked).toBeLessThan(10);
    });
}
