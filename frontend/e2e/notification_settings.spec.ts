import { test, expect } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

test('someone can choose a weekly summary, and only what works can be chosen', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { contact_preferences: { language: 'fr', email_frequency: 'daily' } });
    const saved: unknown[] = [];
    await page.route('**/auth/me/preferences', (route) => {
        const sent = route.request().postDataJSON().contact_preferences;
        if ('email_frequency' in sent) saved.push(sent);
        return route.fulfill({ json: { status: 'ok' } });
    });
    await page.goto('/settings/notifications');

    await expect(page.getByRole('radio', { name: /Une fois par jour/ })).toBeChecked({ timeout: 30_000 });
    await expect(page.getByText('Pas encore disponible')).toBeVisible();
    await expect(page.getByRole('checkbox', { name: /WhatsApp/ })).toHaveCount(0);
    await page.getByRole('radio', { name: /Une fois par semaine/ }).check();
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect.poll(() => saved).toEqual([{ email_notifications: true, email_frequency: 'weekly' }]);

    await page.getByRole('checkbox', { name: /E-mail/ }).uncheck();
    await expect(page.getByRole('radio')).toHaveCount(0); // nothing to time
});
