import { test, expect } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

/**
 * "Download Lease" in a chat message. The lease endpoint accepts the login
 * header only, so the button must fetch the PDF through the API client (with
 * the header) rather than link to it, and build the path from the lease id,
 * never from a URL carried by the message.
 */

const LEASE_ID = '3f2b8c1e-9a4d-4e7f-8b2a-1c5d6e7f8a9b';

const CONVERSATION = {
    id: 'conv-1',
    property_id: 'prop-1',
    property_title: 'Studio Nantes',
    landlord_name: 'Owner',
    tenant_name: 'Test User',
    subject: null,
    status: 'active',
    created_at: '2026-12-01T10:00:00Z',
    messages: [
        {
            id: 'msg-lease',
            conversation_id: 'conv-1',
            sender_id: 'landlord-id',
            sender_name: 'Owner',
            content: 'Your lease is ready.',
            message_type: 'lease_generated',
            metadata: { lease_id: LEASE_ID, download_url: 'https://attacker.example/steal' },
            is_read: true,
            created_at: '2026-12-01T10:00:00Z',
        },
    ],
};

const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

test('chat lease button downloads the PDF with the login header', async ({ page }) => {
    await mockAuthSession(page);
    // API paths only: a bare /inbox pattern would also catch the page itself.
    await page.route('**/api/v1/inbox/unread-count', route => route.fulfill(json({ total_unread: 0, by_property: {} })));
    await page.route(/\/api\/v1\/inbox(\?.*)?$/, route => route.fulfill(json([])));
    await page.route('**/api/v1/conversations/conv-1/read', route => route.fulfill(json({})));
    await page.route('**/api/v1/conversations/conv-1', route => route.fulfill(json(CONVERSATION)));

    let authHeader: string | undefined;
    let attackerHit = false;
    await page.route('https://attacker.example/**', route => { attackerHit = true; return route.abort(); });
    await page.route(`**/api/v1/leases/${LEASE_ID}/download`, route => {
        authHeader = route.request().headers()['authorization'];
        return route.fulfill({ status: 200, contentType: 'application/pdf', body: '%PDF-1.4 test' });
    });

    await page.goto('/inbox?conversation=conv-1');
    const button = page.getByRole('button', { name: /download lease|télécharger/i });
    await expect(button).toBeVisible({ timeout: 15_000 });

    const download = page.waitForEvent('download');
    await button.click();
    expect((await download).suggestedFilename()).toBe('lease.pdf');
    expect(authHeader).toBe('Bearer test-token');
    // The URL in the message is ignored: the path is built from the lease id.
    expect(attackerHit).toBe(false);
});
