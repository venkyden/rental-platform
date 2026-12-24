import { test, expect } from '@playwright/test';
import { translations } from '../lib/i18n';
import { applicantChecks, type ApplicantSummary, type Translate } from '../components/landlord/applicants';

const lookup = (lang: 'en' | 'fr') => (key: string) =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], translations[lang]);

test.describe('student loan letters', () => {
    for (const lang of ['en', 'fr'] as const) {
        test(`the landlord reads "approved, not yet paid out", never months of rent (${lang})`, () => {
            const tenant: ApplicantSummary = {
                id: '1', email: 'student@example.com', identity_verified: false, income_verified: false,
                solvency_verified: true, funds_band: 'loan_approved',
            };
            const rows = applicantChecks(tenant, lookup(lang) as Translate);
            expect(rows.map((row) => row.key)).toEqual(['loan']);
            expect(rows[0].label).toBeTruthy();
            expect(rows[0].detail).toMatch(lang === 'en' ? /not yet paid out/i : /pas encore versé/i);
        });

        test(`the form has a text for every document type and result (${lang})`, () => {
            const keys = [
                ...['bank_statement', 'scholarship_letter', 'sponsorship_letter', 'loan_approval'].map((k) => `docTypes.${k}`),
                ...['covers_12m_plus', 'covers_6m', 'covers_3m', 'covers_under_3m', 'amount_only', 'loan_approved'].map((k) => `bands.${k}`),
                'loanHint',
            ];
            for (const key of keys) expect(lookup(lang)(`verification.intl.${key}`), key).toEqual(expect.any(String));
        });
    }
});
