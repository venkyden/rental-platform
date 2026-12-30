import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const TEXTS = {
    fr: { title: 'Votre candidature est acceptée', message: 'Bonne nouvelle ! « Studio Bouffay »' },
    en: { title: 'Your application was accepted', message: 'Good news! “Studio Bouffay”' },
};

async function notified(page: Page, preferences: Record<string, unknown> | null = null) {
    const saved: Record<string, unknown>[] = [];
    await mockAuthSession(page, { contact_preferences: preferences });
    await page.route('**/auth/me/preferences', route => {
        saved.push(route.request().postDataJSON().contact_preferences);
        return route.fulfill({ status: 200, json: { status: 'ok' } });
    });
    await page.route('**/api/v1/notifications/unread-count', route => route.fulfill({ json: { count: 1 } }));
    await page.route('**/api/v1/notifications?*', route => {
        const language = new URL(route.request().url()).searchParams.get('language') as 'fr' | 'en';
        return route.fulfill({ json: [{
            id: 'n1', type: 'application', ...TEXTS[language], action_url: '/applications', read: false,
            created_at: new Date(Date.now() - 2 * 3_600_000).toISOString(),
        }] });
    });
    return saved;
}

test('the bell is in French, with the right time', async ({ page }) => {
    await notified(page, { language: 'fr' });
    await page.goto('/settings/notifications');
    await page.getByRole('button', { name: 'Notifications, 1 non lue' }).click();
    await expect(page.getByText(TEXTS.fr.title)).toBeVisible();
    await expect(page.getByText('il y a 2 h')).toBeVisible();
    await expect(page.getByText('Tout marquer comme lu')).toBeVisible();
    await expect(page.getByText('Voir toutes les notifications')).toBeVisible();
});

test('the notifications page is in the language on screen', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app-language', 'en'));
    await notified(page, { language: 'en' });
    await page.goto('/notifications');
    await expect(page.getByText(TEXTS.en.title)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Mark all as read' })).toBeVisible();
});

test('the language chosen on the site is kept for emails', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('app-language', 'en'));
    const saved = await notified(page, { language: 'fr' });
    await page.goto('/notifications');
    await expect.poll(() => saved).toEqual([{ language: 'en' }]);
});

test('a new device takes the language of the account', async ({ page }) => {
    const saved = await notified(page, { language: 'en' });
    await page.goto('/notifications');
    await expect(page.getByText(TEXTS.en.title)).toBeVisible();
    expect(saved).toEqual([]);
});

test('saving email choices leaves the language alone', async ({ page }) => {
    const saved = await notified(page, { language: 'fr' });
    await page.goto('/settings/notifications');
    const email = page.getByRole('checkbox').first();
    await expect(email).toBeChecked();
    await email.uncheck({ force: true });
    await page.getByRole('button', { name: /enregistrer/i }).click();
    await expect.poll(() => saved.length).toBe(1);
    expect(saved[0]).toMatchObject({ email_notifications: false });
    expect(saved[0]).not.toHaveProperty('language');
});
