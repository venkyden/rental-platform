import { Page } from '@playwright/test';

/**
 * Shared Playwright helper: a signed-in tenant, without a backend.
 * New specs import this instead of copying it (CLAUDE.md, anti-bloat rules).
 */
export async function mockAuthSession(page: Page, overrides: Record<string, unknown> = {}) {
    await page.route('**/auth/refresh', route =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ access_token: 'test-token', token_type: 'bearer' }),
        }),
    );
    await page.route('**/auth/me', route =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                id: 'test-user-id',
                email: 'test@roomivo.com',
                full_name: 'Test User',
                role: 'tenant',
                email_verified: true,
                identity_verified: true,
                employment_verified: true,
                trust_score: 95,
                onboarding_completed: true,
                preferences: { tenant: { situation: 'student' } }, // else the application form asks
                available_roles: ['tenant'],
                ...overrides,
            }),
        }),
    );
    // The app saves the language on screen to the account.
    await page.route('**/auth/me/preferences', route =>
        route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) }),
    );
    await page.route('**/auth/me/segment-config', route =>
        route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({
                segment: 'standard_tenant',
                segment_name: 'Standard Tenant',
                segment_type: 'demand',
                dashboard_path: '/dashboard',
                common_features: [],
                segment_features: [],
                all_features: [],
                quick_actions: [],
            }),
        }),
    );
}
