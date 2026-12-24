// Applicant data as `/applications/received` returns it, and the honest
// "What we checked" rows built from it. Only results and bands: the backend
// never sends a document or an amount, and nothing here asks for one.

export interface ApplicantSummary {
    id: string;
    full_name?: string | null;
    bio?: string | null;
    email: string;
    identity_verified: boolean;
    income_verified: boolean;
    solvency_verified?: boolean;
    income_band?: string | null;
    funds_band?: string | null;
    funds_from_sponsor?: boolean;
    /** A band exists but was measured on a lower rent than this listing's. */
    band_below_listing_rent?: boolean;
    /** A situation read from a paper that shows no income: 'student' or 'self_employed'. */
    situation_checked?: string | null;
    guarantor_type?: string | null;
    guarantor_status?: string | null;
}

export interface ReceivedApplication {
    id: string;
    property_id: string;
    status: string;
    cover_letter?: string | null;
    created_at: string;
    tenant?: ApplicantSummary | null;
    property?: { id: string; title: string; city: string } | null;
}

export type Translate = (key: string, params?: Record<string, string | number>, fallback?: string) => string;

export interface CheckRow {
    key: string;
    label: string;
    detail?: string;
}

/** Waiting for the landlord's answer. */
export const isOpen = (a: ReceivedApplication) => a.status === 'pending' || a.status === 'reviewing';

const INCOME_BAND_KEYS: Record<string, string> = {
    '>=3.0': 'ge30',
    '>=2.5': 'ge25',
    '>=2.0': 'ge20',
    '<2.0': 'lt20',
};

const FUNDS_BAND_KEYS: Record<string, string> = {
    covers_12m_plus: 'm12',
    covers_6m: 'm6',
    covers_3m: 'm3',
    covers_under_3m: 'lt3',
};

/** Rows for what was checked. Absent checks are left out, never shown as failures. */
export function applicantChecks(tenant: ApplicantSummary | null | undefined, t: Translate): CheckRow[] {
    if (!tenant) return [];
    const rows: CheckRow[] = [];

    if (tenant.identity_verified) {
        rows.push({ key: 'identity', label: t('applicants.checks.identity'), detail: t('applicants.checks.identityHow') });
    }

    const incomeBand = tenant.income_band ? INCOME_BAND_KEYS[tenant.income_band] : undefined;
    const fundsBand = tenant.funds_band ? FUNDS_BAND_KEYS[tenant.funds_band] : undefined;
    if (incomeBand) {
        rows.push({
            key: 'income',
            label: t('applicants.checks.income'),
            detail: t('applicants.checks.incomeHow', { band: t(`applicants.checks.band.${incomeBand}`) }),
        });
    }
    if (tenant.funds_band === 'loan_approved') {
        rows.push({ key: 'loan', label: t('applicants.checks.loan'), detail: t('applicants.checks.loanHow') });
    }
    if (fundsBand) {
        const band = t(`applicants.checks.fundsBand.${fundsBand}`);
        rows.push({
            key: 'funds',
            label: t('applicants.checks.funds'),
            detail: tenant.funds_from_sponsor ? t('applicants.checks.fundsSponsor', { band }) : band,
        });
    }
    if (!incomeBand && !tenant.funds_band && (tenant.solvency_verified || tenant.income_verified || tenant.band_below_listing_rent)) {
        rows.push({
            key: 'income',
            label: t('applicants.checks.incomeNoBand'),
            detail: tenant.band_below_listing_rent ? t('applicants.checks.incomeLowerRent') : t('applicants.checks.incomeNoBandHow'),
        });
    }

    if (tenant.situation_checked === 'student' || tenant.situation_checked === 'self_employed') {
        const key = tenant.situation_checked;
        rows.push({ key: 'situation', label: t(`applicants.checks.situation.${key}`), detail: t(`applicants.checks.situation.${key}How`) });
    }

    if (tenant.guarantor_status === 'verified') {
        rows.push(
            tenant.guarantor_type === 'visale'
                ? { key: 'guarantor', label: t('applicants.checks.visale'), detail: t('applicants.checks.visaleHow') }
                : { key: 'guarantor', label: t('applicants.checks.guarantee') },
        );
    }
    return rows;
}
