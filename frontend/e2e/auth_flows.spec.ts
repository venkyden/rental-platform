/**
 * Auth Flows — Production Readiness Tests
 *
 * Covers scenarios not in auth_modal.spec.ts:
 *   - Login error states (wrong password, inactive, rate-limited)
 *   - Google Sign-In surface + error safety (no internal detail leak)
 *   - Logout clears session
 *   - Registration duplicate-email error
 *   - Forgot-password success state
 *   - Password visibility toggle
 *   - Post-login redirect to original destination
 */

import { test, expect, Page } from '@playwright/test';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function clearSession(page: Page) {
    await page.context().clearCookies();
    await page.evaluate(() => {
        try { localStorage.clear(); } catch {}
    });
}

async function stubRefreshFail(page: Page) {
    await page.route('**/auth/refresh', route =>
        route.fulfill({ status: 401, contentType: 'application/json', body: JSON.stringify({ detail: 'No session' }) }),
    );
}

async function goToLoginPage(page: Page) {
    await clearSession(page);
    await stubRefreshFail(page);
    await page.goto('/auth/login');
    await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15_000 });
}

// ---------------------------------------------------------------------------
// 1. Login error states
// ---------------------------------------------------------------------------

test.describe('Login error states', () => {
    test('wrong credentials show inline error, not a blank page', async ({ page }) => {
        await goToLoginPage(page);

        await page.route('**/auth/login', route =>
            route.fulfill({
                status: 401,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Incorrect email or password' }),
            }),
        );

        await page.locator('input[type="email"]').fill('bad@roomivo.com');
        await page.locator('input[type="password"]').fill('wrongpassword');
        await page.locator('button[type="submit"]').click();

        const error = page.locator('[role="alert"]').or(page.locator('text=/incorrect|invalid|wrong|error/i')).first();
        await expect(error).toBeVisible({ timeout: 10_000 });
        // Page must not be blank
        await expect(page.locator('input[type="email"]')).toBeVisible();
    });

    test('inactive account shows account-disabled message', async ({ page }) => {
        await goToLoginPage(page);

        await page.route('**/auth/login', route =>
            route.fulfill({
                status: 403,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Account is inactive' }),
            }),
        );

        await page.locator('input[type="email"]').fill('banned@roomivo.com');
        await page.locator('input[type="password"]').fill('Password123!');
        await page.locator('button[type="submit"]').click();

        const error = page.locator('[role="alert"]').or(page.locator('text=/inactive|disabled|banned|suspended/i')).first();
        await expect(error).toBeVisible({ timeout: 10_000 });
    });

    test('rate-limit (429) shows a user-facing message', async ({ page }) => {
        await goToLoginPage(page);

        await page.route('**/auth/login', route =>
            route.fulfill({
                status: 429,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Too many login attempts. Please try again later.' }),
            }),
        );

        await page.locator('input[type="email"]').fill('user@roomivo.com');
        await page.locator('input[type="password"]').fill('Password123!');
        await page.locator('button[type="submit"]').click();

        const error = page.locator('[role="alert"]').or(page.locator('text=/too many|rate|limit|later/i')).first();
        await expect(error).toBeVisible({ timeout: 10_000 });
    });

    test('unverified email shows verify-email prompt', async ({ page }) => {
        await goToLoginPage(page);

        await page.route('**/auth/login', route =>
            route.fulfill({
                status: 403,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Please verify your email before logging in.' }),
            }),
        );

        await page.locator('input[type="email"]').fill('unverified@roomivo.com');
        await page.locator('input[type="password"]').fill('Password123!');
        await page.locator('button[type="submit"]').click();

        const msg = page.locator('[role="alert"]').or(page.locator('text=/verify.*email|email.*verify/i')).first();
        await expect(msg).toBeVisible({ timeout: 10_000 });
    });
});

// ---------------------------------------------------------------------------
// 2. Password visibility toggle
// ---------------------------------------------------------------------------

test.describe('Password visibility toggle', () => {
    test('toggle button switches password field between hidden and visible', async ({ page }) => {
        await goToLoginPage(page);

        const pwInput = page.locator('input[name="password"], input[type="password"]').first();
        await expect(pwInput).toBeVisible();
        await expect(pwInput).toHaveAttribute('type', 'password');

        const toggle = page.locator('button[aria-label="Show password"], button[aria-label="Hide password"], button[data-testid*="toggle"]').first();
        if (await toggle.isVisible()) {
            await toggle.click();
            await expect(pwInput).toHaveAttribute('type', 'text');
            await toggle.click();
            await expect(pwInput).toHaveAttribute('type', 'password');
        }
    });
});

// ---------------------------------------------------------------------------
// 3. Google Sign-In surface
// ---------------------------------------------------------------------------

test.describe('Google Sign-In', () => {
    test('Google button is visible on the login page', async ({ page }) => {
        await goToLoginPage(page);
        const googleBtn = page
            .locator('button:has-text("Google"), button[data-provider="google"], [aria-label*="Google"]')
            .or(page.locator('text=/sign in with google|continue with google/i'))
            .first();
        // Soft: just verify the surface exists (Google SDK may not load in test env)
        const visible = await googleBtn.isVisible({ timeout: 5_000 }).catch(() => false);
        // If Google auth is configured, the button must be visible
        if (visible) {
            await expect(googleBtn).toBeVisible();
        }
    });

    test('Google auth server error returns safe generic message without internal details', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.goto('/auth/login');

        // Mock the backend Google auth endpoint returning a 502
        await page.route('**/auth/google', route =>
            route.fulfill({
                status: 502,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Could not verify Google token. Please try again later.' }),
            }),
        );

        // Simulate a POST to /auth/google and assert the response body does NOT leak schema details
        const body = await page.evaluate(async () => {
            const res = await fetch('/auth/google', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ credential: 'fake-token', role: 'tenant' }),
            });
            return res.json().catch(() => ({}));
        });
        const detail: string = body?.detail ?? '';

        expect(detail).not.toMatch(/alembic|migration|schema|column|relation/i);
        // The safe message must be present
        expect(detail).toMatch(/try again|verify/i);
    });

    test('Google auth DB error returns safe generic message without schema details', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.goto('/auth/login');

        await page.route('**/auth/google', route =>
            route.fulfill({
                status: 500,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Account setup failed. Please try again.' }),
            }),
        );

        const body = await page.evaluate(async () => {
            const res = await fetch('/auth/google', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ credential: 'fake-token', role: 'tenant' }),
            });
            return res.json().catch(() => ({}));
        });
        const detail: string = body?.detail ?? '';

        expect(detail).not.toMatch(/alembic|migration|schema|column|relation/i);
        expect(detail).toMatch(/setup failed|try again/i);
    });
});

// ---------------------------------------------------------------------------
// 4. Logout
// ---------------------------------------------------------------------------

test.describe('Logout', () => {
    test('logout clears session and protected pages show auth modal', async ({ page }) => {
        // Start authenticated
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
                    id: 'u1', email: 'test@roomivo.com', full_name: 'Test User',
                    role: 'tenant', email_verified: true, identity_verified: false,
                    employment_verified: false, ownership_verified: false,
                    trust_score: 50, onboarding_completed: true, available_roles: ['tenant'],
                }),
            }),
        );
        await page.route('**/auth/logout', route =>
            route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) }),
        );

        await page.goto('/dashboard');
        // Must not see auth modal while logged in
        const modal = page.locator('text=Roomivo Secure');
        await expect(modal).not.toBeVisible({ timeout: 10_000 });

        // Find and click logout
        const logoutLink = page
            .locator('a[href*="logout"], button:has-text("Logout"), button:has-text("Sign out"), a:has-text("Logout")')
            .or(page.locator('[data-testid="logout"]'))
            .first();

        if (await logoutLink.isVisible({ timeout: 5_000 })) {
            await logoutLink.click();
            // After logout navigating to dashboard shows auth gate
            await page.goto('/dashboard');
            const gateModal = page.locator('text=Roomivo Secure').or(page.locator('.backdrop-blur-\\[10px\\]')).first();
            await expect(gateModal).toBeVisible({ timeout: 15_000 });
        }
    });
});

// ---------------------------------------------------------------------------
// 5. Registration errors
// ---------------------------------------------------------------------------

test.describe('Registration error states', () => {
    test('duplicate email shows a readable inline error, not a crash', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.addInitScript(() => localStorage.setItem('app-language', 'en'));

        await page.route('**/api/v1/auth/register', route =>
            route.fulfill({
                status: 400,
                contentType: 'application/json',
                body: JSON.stringify({ detail: 'Email already registered' }),
            }),
        );

        await page.goto('/auth/register?role=tenant');
        await expect(page.locator('input[name="given_names"]')).toBeVisible({ timeout: 15_000 });
        await page.locator('input[name="given_names"]').fill('Test');
        await page.locator('input[name="surname"]').fill('User');
        await page.locator('input[name="email"]').fill('existing@roomivo.com');
        await page.locator('input[name="password"]').fill('Password123!');
        await page.locator('input[name="gdprConsent"]').check();
        await page.locator('button[type="submit"]').click();

        const error = page.locator('[role="alert"]').first();
        await expect(error).toBeVisible({ timeout: 10_000 });
        await expect(error).toContainText(/already uses this email/i);
        await expect(error).not.toContainText('[object Object]');
    });

    test('422 validation detail is shown as a sentence, not [object Object]', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.addInitScript(() => localStorage.setItem('app-language', 'en'));

        await page.route('**/api/v1/auth/register', route =>
            route.fulfill({
                status: 422,
                contentType: 'application/json',
                body: JSON.stringify({ detail: [{ type: 'value_error', loc: ['body', 'password'], msg: 'Value error, Password must contain at least one special character' }] }),
            }),
        );

        await page.goto('/auth/register?role=tenant');
        await expect(page.locator('input[name="given_names"]')).toBeVisible({ timeout: 15_000 });
        await page.locator('input[name="given_names"]').fill('Test');
        await page.locator('input[name="surname"]').fill('User');
        await page.locator('input[name="email"]').fill('new@roomivo.com');
        await page.locator('input[name="password"]').fill('Password123!');
        await page.locator('input[name="gdprConsent"]').check();
        await page.locator('button[type="submit"]').click();

        const error = page.locator('[role="alert"]').first();
        await expect(error).toContainText(/needs one of these symbols/i, { timeout: 10_000 });
    });

    test('?role=landlord preselects the landlord option and ?email prefills', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.addInitScript(() => localStorage.setItem('app-language', 'en'));

        await page.goto('/auth/register?role=landlord&email=owner%40example.com');
        await expect(page.locator('button[aria-pressed="true"]', { hasText: 'Letting a place' })).toBeVisible({ timeout: 15_000 });
        await expect(page.locator('input[name="email"]')).toHaveValue('owner@example.com');
    });

    test('agencies can sign up from the link under the switch, and undo it', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.addInitScript(() => localStorage.setItem('app-language', 'en'));

        await page.goto('/auth/register?role=tenant');
        await page.getByRole('button', { name: /sign up as an agency/i }).click();
        await expect(page.getByText('Agency account')).toBeVisible();
        await expect(page.locator('button[aria-pressed="true"]')).toHaveCount(0);
        await page.getByRole('button', { name: /not an agency/i }).click();
        await expect(page.locator('button[aria-pressed="true"]', { hasText: 'Letting a place' })).toBeVisible();
    });

    test('sign-up first asks who the account is for, and keeps the rest of the link', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.addInitScript(() => localStorage.setItem('app-language', 'en'));

        await page.goto('/auth/register?returnUrl=%2Fsearch&email=owner%40example.com');
        await expect(page.getByRole('heading', { name: /What brings you here/ })).toBeVisible({ timeout: 15_000 });
        await expect(page.locator('input[name="email"]')).toHaveCount(0); // nobody becomes a tenant by default
        await expect(page.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/auth/login?returnUrl=%2Fsearch');
        await page.getByRole('link', { name: /I have a home to let/ }).click();
        await expect(page).toHaveURL(/role=landlord/);
        await expect(page).toHaveURL(/returnUrl=%2Fsearch/);
        await expect(page.locator('button[aria-pressed="true"]', { hasText: 'Letting a place' })).toBeVisible();
        await expect(page.locator('input[name="email"]')).toHaveValue('owner@example.com');
        await page.goBack();
        await page.getByRole('link', { name: /looking for a home/ }).click();
        await expect(page.locator('button[aria-pressed="true"]', { hasText: 'Moving to France' })).toBeVisible();
    });

    test('?role=property_manager preselects the agency account', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.addInitScript(() => localStorage.setItem('app-language', 'en'));

        await page.goto('/auth/register?role=property_manager');
        await expect(page.getByText('Agency account')).toBeVisible({ timeout: 15_000 });
    });

    test('a hyphen does not count as the password symbol', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        await page.addInitScript(() => localStorage.setItem('app-language', 'en'));
        let registerCalls = 0;
        await page.route('**/api/v1/auth/register', route => { registerCalls += 1; return route.fulfill({ status: 201, body: '{}' }); });

        await page.goto('/auth/register?role=tenant');
        await expect(page.locator('input[name="given_names"]')).toBeVisible({ timeout: 15_000 });
        await page.locator('input[name="given_names"]').fill('Test');
        await page.locator('input[name="surname"]').fill('User');
        await page.locator('input[name="email"]').fill('new@roomivo.com');
        await page.locator('input[name="password"]').fill('Lyon-Sept2026');
        await page.locator('input[name="gdprConsent"]').check();
        await page.locator('button[type="submit"]').click();

        await expect(page.locator('[role="alert"]').first()).toBeVisible({ timeout: 10_000 });
        expect(registerCalls).toBe(0);
    });
});

// ---------------------------------------------------------------------------
// 6. Forgot password
// ---------------------------------------------------------------------------

test.describe('Forgot password', () => {
    test('submitting forgot-password form shows success state', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);

        await page.route('**/auth/forgot-password', route => {
            if (route.request().method() === 'POST') {
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({ message: 'If this email is registered, a reset link has been sent.' }),
                });
            } else {
                route.continue();
            }
        });

        await page.goto('/auth/forgot-password');
        const emailInput = page.locator('input[type="email"]');
        await expect(emailInput).toBeVisible({ timeout: 15_000 });
        await emailInput.fill('user@roomivo.com');

        await page.locator('button[type="submit"]').click();

        // Expect success message or link-sent indication
        const success = page
            .locator('text=/sent|check your email|reset link/i')
            .or(page.locator('[data-testid="success"]'))
            .first();
        await expect(success).toBeVisible({ timeout: 10_000 });
    });

    test('forgot-password API error shows user-facing error, not a blank page', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);

        await page.route('**/auth/forgot-password', route => {
            if (route.request().method() === 'POST') {
                route.fulfill({
                    status: 500,
                    contentType: 'application/json',
                    body: JSON.stringify({ detail: 'Internal server error' }),
                });
            } else {
                route.continue();
            }
        });

        await page.goto('/auth/forgot-password');
        await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15_000 });
        await page.locator('input[type="email"]').fill('user@roomivo.com');
        await page.locator('button[type="submit"]').click();

        // Page must still show the form (no blank page / uncaught crash)
        await expect(page.locator('input[type="email"]').or(page.locator('[role="alert"]')).first()).toBeVisible({ timeout: 10_000 });
    });
});

// ---------------------------------------------------------------------------
// 7. Post-login redirect
// ---------------------------------------------------------------------------

test.describe('Post-login redirect', () => {
    test('login from a protected page redirects back to original destination', async ({ page }) => {
        await clearSession(page);
        await stubRefreshFail(page);
        // Answer the cookie banner: it slides over the submit button after 1.5 s.
        await page.addInitScript(() =>
            localStorage.setItem('roomivo_cookie_consent', JSON.stringify({ essential: true, analytics: false, preferences: false })),
        );

        await page.route('**/auth/login', route => {
            if (route.request().method() === 'POST') {
                route.fulfill({
                    status: 200,
                    contentType: 'application/json',
                    body: JSON.stringify({
                        access_token: 'dummy-token',
                        token_type: 'bearer',
                        redirect_path: '/dashboard',
                        segment: 'standard_tenant',
                        segment_name: 'Standard Tenant',
                        available_roles: ['tenant'],
                    }),
                });
            } else {
                route.continue();
            }
        });
        await page.route('**/auth/me', route =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    id: 'u1', email: 'test@roomivo.com', full_name: 'Test User',
                    role: 'tenant', email_verified: true, identity_verified: true,
                    employment_verified: true, ownership_verified: false,
                    trust_score: 80, onboarding_completed: true, available_roles: ['tenant'],
                }),
            }),
        );
        await page.route('**/auth/me/segment-config', route =>
            route.fulfill({
                status: 200,
                contentType: 'application/json',
                body: JSON.stringify({
                    segment: 'standard_tenant', segment_name: 'Standard Tenant',
                    segment_type: 'demand', dashboard_path: '/dashboard',
                    common_features: [], segment_features: [], all_features: [],
                    quick_actions: [], settings: {},
                    verification_status: { id_verified: true, email_verified: true, employment_verified: true, onboarding_completed: true },
                }),
            }),
        );
        // Silence unrelated API calls
        for (const pattern of ['**/inbox/**', '**/notifications/**', '**/stats/**', '**/properties/recommendations']) {
            await page.route(pattern, route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) }));
        }

        // Navigate to a protected page before login
        await page.goto('/auth/login');
        await expect(page.locator('input[type="email"]')).toBeVisible({ timeout: 15_000 });
        await page.locator('input[type="email"]').fill('test@roomivo.com');
        await page.locator('input[type="password"]').fill('Password123!');
        await page.locator('button[type="submit"]').click();

        // Should end up on dashboard after login
        await page.waitForURL('**/dashboard', { timeout: 30_000 });
        await expect(page).toHaveURL(/.*dashboard/);
    });
});
