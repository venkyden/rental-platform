import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect } from '@playwright/test';
import { translations } from '../lib/i18n';
import { applicantChecks, type ApplicantSummary, type Translate } from '../components/landlord/applicants';

const lookup = (lang: 'en' | 'fr') => (key: string) =>
    key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], translations[lang]);

const rules = readFileSync(join(__dirname, '../../backend/app/services/document_rules.py'), 'utf8');
const codes = [...rules.split('_REFUSALS = {')[1].split('\n}')[0].matchAll(/^ {4}"(\w+)": \(/gm)].map((m) => m[1]);

test.describe('income documents', () => {
    for (const lang of ['en', 'fr'] as const) {
        test(`a school letter reads as student status, not income (${lang})`, () => {
            const tenant: ApplicantSummary = {
                id: '1', email: 'student@example.com', identity_verified: false, income_verified: false, situation_checked: 'student',
            };
            const rows = applicantChecks(tenant, lookup(lang) as Translate);
            expect(rows.map((row) => row.key)).toEqual(['situation']);
            expect(rows[0].label).toMatch(lang === 'en' ? /student status/i : /statut étudiant/i);
            expect(rows[0].detail).toMatch(lang === 'en' ? /not show income/i : /pas de revenus/i);
        });

        test(`every refusal the server can send has a text (${lang})`, () => {
            expect(codes.length).toBeGreaterThan(8);
            for (const code of codes) expect(lookup(lang)(`verification.upload.refusals.${code}`), code).toEqual(expect.any(String));
        });
    }

    for (const [covers, text] of [['yes', /covers this rent/i], ['no', /above its limit/i], ['check', /visale\.fr/i]] as const) {
        test(`a Visale certificate tells the landlord its deadline and what it covers (${covers})`, () => {
            const t: Translate = (key, params) => String(lookup('en')(key)).replace('{{date}}', String(params?.date));
            const tenant: ApplicantSummary = {
                id: '1', email: 'student@example.com', identity_verified: false, income_verified: false,
                guarantor_type: 'visale', guarantor_status: 'verified', guarantee_sign_by: '2027-03-01', guarantee_covers_rent: covers,
            };
            const [row] = applicantChecks(tenant, t);
            expect(row.detail).toMatch(text);
            expect(row.detail).toContain('Lease to sign by 1 March 2027.');
            expect(row.detail).toMatch(/approve the guarantee/i);
            expect(applicantChecks({ ...tenant, guarantor_status: 'expired' }, t)).toEqual([]);
        });
    }
});
