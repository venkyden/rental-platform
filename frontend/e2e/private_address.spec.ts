import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

/** What a student sees of a landlord in the messages before being accepted. */
const ID = '11111111-1111-4111-8111-111111111111';
const CONVERSATION = { id: 'c1', property_id: ID, property_title: 'Studio Commerce', subject: 'Question', status: 'active', created_at: '2026-12-01T10:00:00' };

async function signIn(page: Page, language: 'en' | 'fr') {
    await page.addInitScript((l) => {
        localStorage.setItem('app-language', l);
        localStorage.setItem('roomivo_cookie_consent', JSON.stringify({ essential: true, analytics: false, preferences: false }));
    }, language);
    await page.route(/\/api\/v1\//, route => route.fulfill({ json: [] }));
    await mockAuthSession(page);
    await page.route('**/api/v1/inbox**', route => route.fulfill({ json: [{
        ...CONVERSATION, property_address: 'Nantes', other_party_name: null, last_message_preview: 'Bonjour',
        last_message_at: '2026-12-01T10:00:00', unread_count: 0,
    }] }));
    await page.route('**/api/v1/conversations/c1', route => route.fulfill({ json: {
        ...CONVERSATION, landlord_name: '[Deleted User]', tenant_name: 'Priya Mehta', messages: [],
    } }));
}

test('the inbox makes no encryption claim and names a hidden landlord by role', async ({ page }) => {
    await signIn(page, 'fr');
    await page.goto('/inbox');
    await expect(page.getByText('Propriétaire', { exact: true })).toBeVisible();
    await expect(page.getByText(/end-to-end|bout en bout/i)).toHaveCount(0);
    await expect(page.getByText('null')).toHaveCount(0);
});

test('a conversation reads in French, with a deleted account named as such', async ({ page }) => {
    await signIn(page, 'fr');
    await page.goto('/inbox?conversation=c1');
    await expect(page.getByText('Compte supprimé')).toBeVisible();
    await expect(page.getByText('Voir le bien')).toBeVisible();
    await expect(page.getByPlaceholder('Écrire un message…')).toBeVisible();
});
