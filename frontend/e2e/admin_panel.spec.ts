import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const WHY = 'Annonces copiées sur un autre site.';

async function panel(page: Page, open = true) {
    const calls: { path: string; body: unknown }[] = [];
    const person = { id: 'p1', name: 'Vikas Mehta', email: 'vikas@example.test', role: 'landlord', active: true, admin: false, email_confirmed: true, identity_checked: false, joined: '2026-12-01T10:00:00Z' };
    const log: Record<string, unknown>[] = [];
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page, { role: 'admin', available_roles: ['admin'], email: 'admin@example.test' });
    await page.route(/\/api\/v1\/(admin|reports)\//, route => {
        const { pathname } = new URL(route.request().url());
        const path = pathname.replace('/api/v1', '');
        if (route.request().method() === 'POST') {
            const body = route.request().postDataJSON();
            calls.push({ path, body });
            if (path === '/admin/access') {
                if (body.code !== '123456') return route.fulfill({ status: 400, json: { detail: 'admin_code_wrong' } });
                open = true;
            }
            if (path.endsWith('/suspend')) {
                person.active = false;
                log.unshift({ id: 'l1', admin: 'admin@example.test', action: 'account_suspended', target_id: 'p1', reason: body.reason, created_at: '2026-12-31T10:00:00Z' });
            }
            return route.fulfill({ json: {} });
        }
        const answers: Record<string, unknown> = {
            '/admin/access': { open },
            '/admin/overview': { accounts: { tenant: 3, landlord: 2 }, suspended: 0, listings: { active: 1, draft: 1 }, reports_waiting: 0, lease_reviews_waiting: 0, agencies_waiting: 1, incidents_open: 0 },
            '/admin/accounts': [person], '/admin/verifications/pending': [], '/admin/log': log,
            '/admin/listings': [{ id: 'annonce-1', title: 'Studio près du canal', city: 'Nantes', status: 'active', owner_email: person.email }],
        };
        return route.fulfill({ json: answers[path] ?? [] });
    });
    await page.goto('/admin');
    return calls;
}

test('the emailed code opens the panel; a wrong one does not', async ({ page }) => {
    await panel(page, false);
    await page.getByRole('button', { name: 'Recevoir un code' }).click({ timeout: 45_000 });
    await expect(page.getByRole('heading', { name: 'Trouver un compte' })).toHaveCount(0);
    await page.getByLabel('Les 6 chiffres reçus').fill('000000');
    await page.getByRole('button', { name: /Ouvrir l.administration/ }).click();
    await expect(page.getByText(/Ce code est incorrect/)).toBeVisible();
    await page.getByLabel('Les 6 chiffres reçus').fill('123456');
    await page.getByRole('button', { name: /Ouvrir l.administration/ }).click();
    await expect(page.getByRole('heading', { name: 'Trouver un compte' })).toBeVisible();
});

test('suspending an account needs a reason and is written in the log', async ({ page }) => {
    const calls = await panel(page);
    await page.getByLabel(/Nom, e-mail/).fill('vikas', { timeout: 45_000 });
    await page.getByRole('button', { name: 'Rechercher' }).first().click();
    await page.getByRole('button', { name: 'Suspendre le compte' }).click();
    const confirm = page.getByRole('button', { name: 'Suspendre le compte' });
    await expect(confirm).toBeDisabled();
    expect(calls).toEqual([]);
    await page.getByLabel(/Motif, envoyé/).fill(WHY);
    await confirm.click();
    await expect(page.getByText('Ce compte est suspendu.')).toBeVisible();
    await expect(page.getByText('Compte suspendu', { exact: true })).toBeVisible();
    expect(calls).toEqual([{ path: '/admin/accounts/p1/suspend', body: { reason: WHY } }]);
});

test('a listing is taken down with a problem, a ground and a reason', async ({ page }) => {
    const calls = await panel(page);
    await page.getByLabel(/Titre, ville/).fill('studio', { timeout: 45_000 });
    await page.getByRole('button', { name: 'Rechercher' }).last().click();
    await page.getByRole('button', { name: /Retirer l.annonce/ }).click();
    await page.getByLabel(/Motif, envoyé/).fill(WHY);
    await expect(page.getByRole('button', { name: /Retirer l.annonce/ })).toBeDisabled();
    await page.getByLabel('Problème').selectOption('scam');
    await page.getByLabel('Fondement').selectOption('terms');
    await page.getByRole('button', { name: /Retirer l.annonce/ }).click();
    await expect.poll(() => calls).toEqual([{ path: '/reports/admin/listings/annonce-1/take-down', body: { category: 'scam', ground: 'terms', reason: WHY } }]);
});
