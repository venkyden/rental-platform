import { test, expect, Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

/** Search must never hide homes behind a budget the visitor did not choose. */
const requests: URL[] = [];

async function openSearch(page: Page, path: string, mode?: string, language = 'en') {
    requests.length = 0;
    await page.addInitScript((l) => localStorage.setItem('app-language', l), language);
    if (mode) {
        await mockAuthSession(page);
        await page.route('**/auth/me/segment-config', route => route.fulfill({
            json: { segment: 'D1', segment_name: 'Student', settings: { default_filter_mode: mode }, quick_actions: [] },
        }));
    } else {
        await page.route('**/auth/refresh', route => route.fulfill({ status: 401, json: { detail: 'none' } }));
    }
    await page.route(/\/api\/v1\/properties(\?|$)/, route => {
        requests.push(new URL(route.request().url()));
        return route.fulfill({ json: [] });
    });
    await page.goto(path);
    await expect.poll(() => requests.length).toBeGreaterThan(0);
    await page.waitForTimeout(1200); // a late default would send a second request
}
const last = () => requests[requests.length - 1].searchParams;

for (const mode of ['budget', 'location', 'term']) {
    test(`a signed-in student gets no hidden filter (${mode})`, async ({ page }) => {
        await openSearch(page, '/search?q=Nantes', mode);
        expect(last().get('city')).toBe('Nantes');
        expect(last().has('max_rent')).toBe(false);
        expect(last().has('furnished')).toBe(false);
    });
}

test('a signed-out visitor has no budget limit until they choose one', async ({ page }) => {
    await openSearch(page, '/search');
    expect(last().has('max_rent')).toBe(false);
    const budget = page.getByRole('slider', { name: 'Budget, charges included' });
    await expect(budget).toHaveAttribute('aria-valuetext', 'No limit');

    await budget.fill('800');
    await expect.poll(() => last().get('max_rent')).toBe('800');
    await expect(budget).toHaveAttribute('aria-valuetext', '€800');

    // The far end of the slider means "no limit", not "5,000 at most".
    await budget.fill('5000');
    await expect.poll(() => last().has('max_rent')).toBe(false);
});

test('a budget in the link is applied, and clearing the filters removes it', async ({ page }) => {
    await openSearch(page, '/search?max_rent=600');
    expect(last().get('max_rent')).toBe('600');
    await page.getByRole('button', { name: 'Clear filters' }).first().click();
    await expect.poll(() => last().has('max_rent')).toBe(false);
});

test('the budget is labelled in French, charges included', async ({ page }) => {
    await openSearch(page, '/search', undefined, 'fr');
    await expect(page.getByRole('slider', { name: 'Budget, charges comprises' })).toHaveAttribute('aria-valuetext', 'Sans limite');
});
