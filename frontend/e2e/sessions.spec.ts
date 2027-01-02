import { test, expect, Page, BrowserContext } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const token = (id: string) => `x.${Buffer.from(JSON.stringify({ user_id: id })).toString('base64url')}.x`;

/** The sign-in cookie as the server sees it: one account for the whole browser. */
async function server(page: Page, session: { account: string | null; stay?: boolean; logoutFails?: boolean; newTab?: boolean }) {
    const calls: string[] = [];
    // Unless it is a new tab, the page was already signed in here and is only loading again.
    if (!session.newTab) await page.addInitScript(() => sessionStorage.setItem('roomivo_tab', '1'));
    await page.addInitScript(() => localStorage.setItem('app-language', 'fr'));
    await mockAuthSession(page);
    await page.route(/\/api\/v1\/auth\/(refresh|login|logout|me)(\?.*)?$/, route => {
        const url = new URL(route.request().url());
        const what = url.pathname.split('/').pop()!;
        if (what === 'me') {
            const who = JSON.parse(Buffer.from(route.request().headers().authorization.split('.')[1], 'base64url').toString()).user_id;
            return route.fulfill({ json: { id: who, email: `${who}@example.test`, full_name: who, role: 'tenant', available_roles: ['tenant'], email_verified: true, onboarding_completed: true } });
        }
        calls.push(what + url.search + (what === 'login' && route.request().postData()!.includes('stay=true') ? '+stay' : ''));
        if (what === 'logout') {
            if (session.logoutFails) return route.abort('failed');
            session.account = null;
            return route.fulfill({ json: {} });
        }
        if (what === 'login') session.account = 'priya';
        if (!session.account) return route.fulfill({ status: 401, json: { detail: 'none' } });
        return route.fulfill({ json: { access_token: token(session.account), stay: Boolean(session.stay), redirect_path: '/settings/account' } });
    });
    return calls;
}

const SLOW = { timeout: 45_000 };
/** The settings page shows the account's name in its first field. */
const signedIn = (page: Page, name: string) => page.locator(`input[value="${name}"]`).first();

test('the sign-in page names the open session and lets another person in', async ({ page }) => {
    await server(page, { account: 'arjun' });
    await page.goto('/auth/login');
    await expect(page.getByText('Avec arjun@example.test.')).toBeVisible(SLOW);
    await page.getByRole('button', { name: 'Changer de compte' }).click();
    await expect(page.locator('#email')).toBeVisible();
    await expect(page).toHaveURL(/\/auth\/login$/);
});

test('staying signed in is a choice', async ({ page }) => {
    const calls = await server(page, { account: null });
    await page.goto('/auth/login');
    await page.locator('#email').fill('priya@example.test', SLOW);
    await page.locator('#password').fill('Passw0rd!23');
    const stay = page.getByRole('checkbox', { name: /Rester connecté/ });
    await expect(stay).not.toBeChecked();
    await stay.check();
    await page.getByRole('button', { name: /Se connecter|Je me connecte|Connexion/ }).last().click();
    await expect(page).toHaveURL(/\/settings\/account/, SLOW);
    expect(calls).toContain('login+stay');
});

for (const stay of [false, true]) {
    test(`an hour of silence ${stay ? 'does not sign out someone who chose to stay' : 'signs the person out of this browser'}`, async ({ page }) => {
        const calls = await server(page, { account: 'arjun', stay });
        await page.clock.install();
        await page.goto('/settings/account');
        await expect(signedIn(page, 'arjun')).toBeVisible(SLOW);
        await page.clock.fastForward('50:00');
        await page.mouse.click(5, 5); // still there: the hour starts again
        await page.clock.fastForward('50:00');
        await expect(page).toHaveURL(/\/settings\/account/);
        await page.clock.fastForward('15:00');
        if (stay) {
            await expect(page).toHaveURL(/\/settings\/account/);
            expect(calls.filter(c => c.startsWith('logout'))).toEqual([]);
        } else {
            await expect(page.getByText(/une heure sans activité/)).toBeVisible(SLOW);
            await expect(page).toHaveURL(/returnUrl=%2Fsettings%2Faccount/);
            expect(calls).toContain('logout?this_browser=true');
        }
    });
}

test('the hour also counts while the site is closed', async ({ page }) => {
    const calls = await server(page, { account: 'arjun' });
    await page.addInitScript(() => {
        if (!sessionStorage.getItem('set')) localStorage.setItem('roomivo_last_active', String(Date.now() - 65 * 60_000));
        sessionStorage.setItem('set', '1');
    });
    await page.goto('/settings/account');
    await expect(page.getByText(/une heure sans activité/)).toBeVisible(SLOW);
    expect(calls).toContain('logout?this_browser=true');
});

test('a sign-out the server never heard of still holds after a reload', async ({ page }) => {
    const session = { account: 'arjun' as string | null, logoutFails: true };
    const calls = await server(page, session);
    await page.goto('/auth/logout');
    await expect(page).toHaveURL(url => url.pathname === '/', SLOW);
    session.logoutFails = false;
    calls.length = 0;
    await page.goto('/auth/login');
    await expect(page.locator('#email')).toBeVisible(SLOW);
    await expect(page.getByText('arjun@example.test')).toHaveCount(0);
    expect(calls).toContain('logout');
    expect(calls).not.toContain('refresh');
    expect(session.account).toBeNull();
});

test('another tab follows when someone else signs in', async ({ page, context }: { page: Page; context: BrowserContext }) => {
    const session = { account: 'arjun' as string | null };
    await server(page, session);
    await page.goto('/settings/account');
    await expect(signedIn(page, 'arjun')).toBeVisible(SLOW);
    const other = await context.newPage();
    await server(other, session);
    await other.goto('/auth/login');
    session.account = 'priya';
    await other.evaluate(() => localStorage.setItem('roomivo_session_account', 'priya'));
    await expect(signedIn(page, 'priya')).toBeVisible(SLOW);
    await expect(signedIn(page, 'arjun')).toHaveCount(0);
});

test('closing the last tab ends the session', async ({ page, context }) => {
    const session = { account: null as string | null, newTab: true };
    await server(page, session);
    await page.goto('/auth/login');
    await page.locator('#email').fill('priya@example.test', SLOW);
    await page.locator('#password').fill('Passw0rd!23');
    await page.getByRole('button', { name: /Se connecter|Je me connecte|Connexion/ }).last().click();
    await expect(signedIn(page, 'priya')).toBeVisible(SLOW);
    await page.reload();
    await expect(signedIn(page, 'priya')).toBeVisible(SLOW);

    const second = await context.newPage();
    await server(second, session);
    await second.goto('/settings/account');
    await expect(signedIn(second, 'priya')).toBeVisible(SLOW); // the first tab is still open

    await page.close();
    await second.close();
    const later = await context.newPage();
    const calls = await server(later, session);
    await later.goto('/settings/account');
    await expect(later.getByRole('heading', { name: 'Bon retour parmi nous' })).toBeVisible(SLOW);
    await expect(signedIn(later, 'priya')).toHaveCount(0);
    expect(calls).toContain('logout?this_browser=true');
    expect(session.account).toBeNull();
});

test('closing the last tab keeps the session of someone who chose to stay', async ({ page }) => {
    const calls = await server(page, { account: 'arjun', stay: true, newTab: true });
    await page.goto('/settings/account');
    await expect(signedIn(page, 'arjun')).toBeVisible(SLOW);
    expect(calls.filter(c => c.startsWith('logout'))).toEqual([]);
});
