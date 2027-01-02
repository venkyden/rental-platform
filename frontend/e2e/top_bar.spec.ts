/**
 * The top bar: everything in it fits at every width, signed out and signed in.
 */
import { test, expect } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';

const WIDTHS = [320, 344, 360, 390, 639, 640, 700, 768, 820, 1023, 1024, 1180, 1280, 1343, 1344, 1440];

for (const who of ['signed out', 'tenant', 'landlord', 'property_manager']) {
    for (const lang of ['en', 'fr']) {
        test(`the top bar fits at every width (${who}, ${lang})`, async ({ page }) => {
            await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
            if (who !== 'signed out') await mockAuthSession(page, { role: who, available_roles: [who] });
            else await page.route('**/auth/refresh', r => r.fulfill({ status: 401, json: {} }));
            await page.goto(who === 'signed out' ? '/' : '/settings/account');
            const bar = page.locator('header > div').first();
            await expect(bar.locator(who === 'signed out' ? 'a[href="/auth/register"]' : 'button:has(svg.lucide-chevron-down)')).toBeVisible({ timeout: 30_000 });

            const problems: string[] = [];
            for (const width of WIDTHS) {
                await page.setViewportSize({ width, height: 800 });
                await page.waitForTimeout(600); // the links change size over half a second
                problems.push(...await bar.evaluate((el, w) => {
                    const edge = el.getBoundingClientRect().right;
                    const name = [...el.querySelectorAll('span')].find(s => s.textContent === 'Roomivo')!.getBoundingClientRect();
                    const boxes = [...el.querySelectorAll('a, button')].slice(1) // the first is the logo's link
                        .map(c => c.getBoundingClientRect()).filter(b => b.width > 0);
                    const found: string[] = [];
                    if (Math.max(...boxes.map(b => b.right)) > edge - 8) found.push(`${w}: sticks out of the bar`);
                    if (Math.min(...boxes.map(b => b.left)) < name.right + 4) found.push(`${w}: touches the Roomivo name`);
                    boxes.forEach((b, i) => { if (i && b.left < boxes[i - 1].right - 1) found.push(`${w}: two controls overlap`); });
                    const links = el.querySelector('nav')?.getBoundingClientRect();
                    const languages = el.querySelector('[data-testid="lang-switch-en"]')!.parentElement!.getBoundingClientRect();
                    if (links?.width && languages.width && languages.left - links.right < 12) found.push(`${w}: the links touch the language switch`);
                    return found;
                }, width));
            }
            expect(problems).toEqual([]);
        });
    }
}
