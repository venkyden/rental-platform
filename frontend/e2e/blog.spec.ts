import { test, expect, type Page } from '@playwright/test';
import { SIDES } from '../lib/blog';
import { translations } from '../lib/i18n';

const links = SIDES.flatMap((side) => side.groups.flatMap((group) => group.links));
const TITLE = { fr: 'À lire avant de louer', en: 'Read this before you rent' } as const;

/** Presses the language button, in the phone menu when there is one. */
const pressLanguage = async (page: Page, lang: 'fr' | 'en') => {
    const button = page.getByTestId(`lang-switch-${lang}`).first();
    if (!(await button.isVisible())) await page.locator('button:has(svg.lucide-menu)').first().click();
    await page.getByTestId(`lang-switch-${lang}`).locator('visible=true').first().click();
};

for (const lang of ['fr', 'en'] as const) {
    test(`every reference is on the page without JavaScript (${lang})`, async ({ browser }) => {
        const context = await browser.newContext({ javaScriptEnabled: false });
        const page = await context.newPage();
        await page.goto(`/blog/${lang}`);
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(TITLE[lang]);
        await expect(page.getByTestId('blog')).toHaveAttribute('lang', lang);
        const shown = page.getByTestId('blog').getByRole('listitem').getByRole('link');
        await expect(shown).toHaveCount(links.length);
        for (const [i, link] of links.entries()) await expect(shown.nth(i)).toHaveAttribute('href', link.url[lang]);
        await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', new RegExp(`/blog/${lang}$`));
        for (const other of ['fr', 'en']) await expect(page.locator(`link[rel="alternate"][hreflang="${other}"]`)).toHaveAttribute('href', new RegExp(`/blog/${other}$`));
        await context.close();
    });

    test(`an older language choice does not fight the address (${lang})`, async ({ page }) => {
        const older = lang === 'fr' ? 'en' : 'fr';
        await page.goto('/guide');
        await page.evaluate((l) => localStorage.setItem('app-language', l), older);
        await page.goto(`/blog/${lang}`);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await page.waitForTimeout(800); // long enough for a wrong redirect
        await expect(page).toHaveURL(new RegExp(`/blog/${lang}$`));
        // The language button, then the link at the foot of the page.
        await pressLanguage(page, older);
        await expect(page).toHaveURL(new RegExp(`/blog/${older}$`));
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(TITLE[older]);
        await page.goto(`/blog/${older}`);
        await page.locator(`a[hreflang="${lang}"][href="/blog/${lang}"]`).click();
        await expect(page).toHaveURL(new RegExp(`/blog/${lang}$`));
        await page.waitForTimeout(800);
        await expect(page).toHaveURL(new RegExp(`/blog/${lang}$`));
    });

    test(`the guides lead to the blog (${lang})`, async ({ page }) => {
        await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
        await page.goto('/guide');
        await page.getByRole('link', { name: translations[lang].guide.reading.title }).click();
        await expect(page).toHaveURL(new RegExp(`/blog/${lang}$`));
    });

    test(`both footers lead to the blog (${lang})`, async ({ page }) => {
        await page.addInitScript((l) => localStorage.setItem('app-language', l), lang);
        for (const path of ['/', '/guide']) {
            await page.goto(path);
            await page.locator('footer').getByRole('link', { name: 'Blog', exact: true }).click();
            await expect(page).toHaveURL(new RegExp(`/blog/${lang}$`));
        }
    });
}

test('the addresses: /blog goes to French, an unknown language does not exist, the sitemap lists both', async ({ request }) => {
    expect((await request.get('/blog')).url()).toMatch(/\/blog\/fr$/);
    expect((await request.get('/blog/de')).status()).toBe(404);
    const sitemap = await (await request.get('/sitemap.xml')).text();
    for (const lang of ['fr', 'en']) expect(sitemap).toContain(`/blog/${lang}</loc>`);
});

test('nothing is cut off from small phones to wide screens', async ({ page }) => {
    for (const lang of ['fr', 'en']) {
        await page.goto(`/blog/${lang}`);
        for (const width of [320, 390, 768, 1024, 1440]) {
            await page.setViewportSize({ width, height: 800 });
            const cutOff = await page.evaluate(() => Array.from(document.querySelectorAll('[data-testid="blog"] :is(h1,h2,h3,p,a)'))
                .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1).map((el) => el.textContent?.slice(0, 40)));
            expect(cutOff, `${lang} at ${width}px`).toEqual([]);
        }
    }
});

test('the references follow the rules: secure links, no competitor, no named state file service', () => {
    const all = JSON.stringify(SIDES);
    expect(all).not.toMatch(/dossier\s?facile|studapart|leboncoin|seloger|pap\.fr|guaranteed|\bsafe\b/i);
    for (const link of links) for (const lang of ['fr', 'en'] as const) {
        expect(link.url[lang]).toMatch(/^https:\/\//);
        expect(link.note[lang].length).toBeGreaterThan(10);
    }
});
