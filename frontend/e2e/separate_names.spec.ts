import { test, expect } from '@playwright/test';
import { splitName } from '../lib/names';

test('sign-up sends the full name and the given names', async ({ page }) => {
    let sent: Record<string, unknown> = {};
    await page.route('**/auth/register', route => {
        if (route.request().method() !== 'POST') return route.fallback();
        sent = route.request().postDataJSON();
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{}' });
    });
    await page.goto('/auth/register?role=tenant');
    await page.locator('input[name="given_names"]').fill(' Arjun  Vikas ');
    await page.locator('input[name="surname"]').fill('Mehta');
    await page.locator('input[name="email"]').fill('arjun@example.com');
    await page.locator('input[name="password"]').fill('SecurePass1!');
    await page.locator('input[name="gdprConsent"]').check();
    await page.locator('button[type="submit"]').click();
    await expect.poll(() => sent.full_name).toBe('Arjun Vikas Mehta');
    expect(sent.first_name).toBe('Arjun Vikas');
});

test('settings split a stored name into its two fields', () => {
    expect(splitName('Arjun Vikas Mehta', 'Arjun Vikas')).toEqual({ given: 'Arjun Vikas', surname: 'Mehta' });
    expect(splitName('MEHTA Arjun', 'Arjun')).toEqual({ given: 'Arjun', surname: 'MEHTA' });
    expect(splitName('Arjun Mehta', null)).toEqual({ given: 'Arjun', surname: 'Mehta' });
    expect(splitName('Suharto', null)).toEqual({ given: 'Suharto', surname: '' });
    expect(splitName(null, null)).toEqual({ given: '', surname: '' });
});
