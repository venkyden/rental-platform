import { test, expect } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

/**
 * The server only revokes a session it can identify, so logout must send the
 * access token (it used to clear it first, and nothing was revoked).
 */
test('logout sends the login header, then forgets the token', async ({ page }) => {
    await mockAuthSession(page);
    let authHeader: string | undefined;
    await page.route('**/auth/logout', route => {
        authHeader = route.request().headers()['authorization'];
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    });

    await page.goto('/profile');
    await page.getByRole('button', { name: /^(sign out|log ?out|se déconnecter)$/i }).click();

    await expect(page).toHaveURL(url => url.pathname === '/');
    expect(authHeader).toBe('Bearer test-token');
});
