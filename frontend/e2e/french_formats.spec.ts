import { test, expect, type Page } from '@playwright/test';

async function signIn(page: Page, role: 'tenant' | 'landlord') {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await page.route('**/auth/refresh', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ access_token: 'x' }) }));
    await page.route('**/auth/me', r => r.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({
            id: 'u1', email: 'arjun@example.com', full_name: 'Mehta Arjun', first_name: 'Arjun', role, available_roles: [role],
            email_verified: true, onboarding_completed: true, verification_status: {}, preferences: { budget: 1200, location_preference: { lat: 1 } },
        }),
    }));
}

for (const role of ['tenant', 'landlord'] as const) {
    test(`the French menu bar fits at every width (${role})`, async ({ page }) => {
        await signIn(page, role);
        await page.goto('/profile');
        await expect(page.locator('header .glass').first()).toBeVisible();
        for (const width of [360, 800, 1024, 1280, 1440]) {
            await page.setViewportSize({ width, height: 800 });
            const spill = await page.locator('header .glass').first().evaluate((bar) => {
                const edge = bar.getBoundingClientRect().right;
                return Math.max(...[...bar.querySelectorAll('button, a')].map((el) => el.getBoundingClientRect().right)) - edge;
            });
            expect(spill, `${width}px`).toBeLessThanOrEqual(0);
        }
    });
}

test('the French profile and search are written in French', async ({ page }) => {
    await signIn(page, 'tenant');
    await page.route('**/properties?**', r => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/profile');
    await expect(page.getByText('Choisi sur la carte')).toBeVisible();
    await expect(page.getByText('Locataire', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(/^1\s200\s€$/)).toBeVisible();
    await page.goto('/search?max_rent=1200');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Arjun');
    await expect(page.getByText(/^1\s200\s€$/)).toBeVisible();
});
