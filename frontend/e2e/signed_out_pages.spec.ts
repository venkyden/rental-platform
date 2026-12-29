import { test, expect } from '@playwright/test';

for (const path of ['/settings/account', '/dashboard/landlord', '/disputes', '/disputes/d1']) {
    test(`${path} asks a signed-out visitor to sign in`, async ({ page }) => {
        await page.route('**/auth/refresh', r => r.fulfill({ status: 401, contentType: 'application/json', body: '{}' }));
        await page.goto(path);
        await expect(page.locator('input[type="password"]').first()).toBeVisible({ timeout: 15_000 });
    });
}
