import { test, expect, type Page } from '@playwright/test';
import { mockAuthSession } from './fixtures/auth';
import { applicantChecks } from '../components/landlord/applicants';

const pdf = (name: string) => ({ name, mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });

async function open(page: Page, status: object, language = 'en') {
    await page.addInitScript((l) => localStorage.setItem('app-language', l), language);
    await mockAuthSession(page);
    await page.route('**/verification/status', (r) => r.fulfill({ json: status }));
    await page.route('**/verification/guarantor/init', (r) => r.fulfill({ json: {} }));
    await page.goto('/verify/guarantor');
}

test('one file ticks off what it holds and says what is missing', async ({ page }) => {
    await page.route('**/verification/guarantor/papers', (r) => r.fulfill({
        json: { found: ['address', 'income', 'tax'], missing: ['identity'], refused: [{ kind: 'bank_details', code: 'not_needed' }] },
    }));
    await open(page, { guarantor_type: null, guarantor_status: null });
    await page.getByRole('button', { name: /A parent or friend/ }).click();

    const input = page.locator('input[type="file"]');
    await expect(input).toBeDisabled(); // nothing is read before the guarantor agrees
    await page.getByRole('checkbox').check();
    await input.setInputFiles(pdf('everything.pdf'));

    await expect(page.getByText('Bank details (RIB): leave it out')).toBeVisible();
    await expect(page.locator('li', { hasText: 'Identity' }).locator('.border-dashed')).toHaveCount(1);
    await expect(page.locator('li .border-dashed')).toHaveCount(1);
});

test('a started file opens where the student left it, and finishes', async ({ page }) => {
    await page.route('**/verification/guarantor/papers', (r) => r.fulfill({ json: { found: [], missing: [], refused: [] } }));
    await open(page, { guarantor_type: 'physical', guarantor_status: 'pending', guarantor_data: { missing: ['tax'] } }, 'fr');
    await expect(page.getByRole('heading', { name: 'Les papiers de votre garant' })).toBeVisible();
    await expect(page.locator('li .border-dashed')).toHaveCount(1);
    await page.getByRole('checkbox').check();
    await page.locator('input[type="file"]').setInputFiles([pdf('avis.pdf'), pdf('extra.pdf')]);
    await expect(page).toHaveURL(/\/verification$/);
});

test('papers sent before they were read can be sent again', async ({ page }) => {
    await open(page, { guarantor_type: 'physical', guarantor_status: 'submitted', guarantor_data: {} });
    await page.getByRole('button', { name: 'Send the papers again' }).click();
    await expect(page.getByRole('heading', { name: "Your guarantor's papers" })).toBeVisible();
});

test('a landlord reads yes or no about three times the rent, never an amount', () => {
    const t = (key: string) => key;
    const tenant = { id: '1', email: 'a@example.com', identity_verified: false, income_verified: false, guarantor_type: 'physical', guarantor_status: 'verified', guarantor_checked_on: '2026-12-24' };
    const detail = (covers: string | null) => applicantChecks({ ...tenant, guarantor_income_covers: covers }, t)[0].detail;
    expect(applicantChecks({ ...tenant, guarantor_income_covers: 'yes' }, t)[0].label).toBe('applicants.checks.papers');
    expect(detail('yes')).toContain('guarantorIncome.yes');
    expect(detail('no')).toContain('guarantorIncome.no');
    expect(detail(null)).toContain('guarantorIncome.unknown');
    expect(detail('yes')).toContain('papersHow'); // the guarantee itself is still to be signed
});
