/**
 * Shared reading of a tenant's real data for the home, applications and
 * checks screens. Everything here maps backend values to what the screens
 * show; nothing is invented. Sources:
 *   GET /verification/status   identity, solvency, guarantor, banded results
 *   GET /applications/me       applications with property + the tenant's own summary
 *   GET /leases/               leases where the user is the tenant
 *   GET /esign/leases/{id}/status   whether the tenant has signed
 */

export interface TenantApplication {
    id: string;
    property_id: string;
    status: string;
    created_at: string;
    updated_at?: string | null;
    property?: { id: string; title: string; city?: string } | null;
    /** What the owner sees about the applicant (TenantSummary). */
    tenant?: {
        identity_verified: boolean;
        income_verified?: boolean;
        solvency_verified?: boolean;
        situation_checked?: string | null;
        guarantor_type?: string | null;
        guarantor_status?: string | null;
        bio?: string | null;
    } | null;
}

export interface TenantLease {
    id: string;
    property_id: string;
    tenant_id?: string | null;
    status: string;
    /** False until the landlord has uploaded the document to sign. */
    document_present?: boolean;
}

export interface VerificationStatus {
    identity_verified: boolean;
    solvency_verified?: boolean;
    income_verified?: boolean;
    ownership_verified?: boolean;
    guarantor_type?: string | null;
    guarantor_status?: string | null;
    guarantor_data?: { validity_date?: string | null; rent_limits?: Record<string, number> | null } | null;
    identity_data?: { solvency_ratio?: string | null; solvency_assurance?: string | null } | null;
    income_data?: {
        situation?: { kind: string } | null;
        solvency_ratio?: string | null;
        solvency_assurance?: string | null;
        funds_coverage?: { funds_band?: string | null; assurance?: string | null; valid_until?: string | null } | null;
    } | null;
}

/** Application statuses from backend/app/models/application.py, plus the string the lease generator sets. */
export const isAccepted = (status: string) => status === 'approved' || status === 'lease_created';
export const isOpen = (status: string) => status === 'pending' || status === 'reviewing';

/** Lease statuses that mean both parties have signed (esign sets `signed`). */
export const isLeaseSigned = (status: string) => status === 'signed' || status === 'active';

/** The lease that belongs to an accepted application: same listing, this tenant; one that can be signed comes first. */
export function leaseFor(app: TenantApplication, leases: TenantLease[], userId: string): TenantLease | undefined {
    const own = leases.filter((l) => l.property_id === app.property_id && l.tenant_id === userId);
    return own.find((l) => l.document_present) ?? own[0];
}

/** Ready for signatures: the document is there and not everyone has signed. */
export const isSignable = (lease: TenantLease) => Boolean(lease.document_present) && !isLeaseSigned(lease.status);

/**
 * The banded income result, as an i18n key under `tenantHome.bands`, or null
 * when no band was computed (e.g. French payslips, which are checked without a
 * rent to compare). Never an amount.
 */
export function bandKey(status: VerificationStatus | null): string | null {
    if (!status) return null;
    // Same order and rule as the backend's User.income_band, so the tenant is
    // told exactly what a landlord sees: the income rail first, then the tax
    // notice rail, and only a band that was actually checked.
    const checked = (d?: { solvency_ratio?: string | null; solvency_assurance?: string | null } | null) =>
        d?.solvency_ratio && d.solvency_assurance && d.solvency_assurance !== 'UNVERIFIED' ? d.solvency_ratio : null;
    const ratio = checked(status.income_data) || checked(status.identity_data);
    const ratioKeys: Record<string, string> = {
        '>=3.0': 'ratio3',
        '>=2.5': 'ratio25',
        '>=2.0': 'ratio2',
        '<2.0': 'ratioUnder2',
        income_only: 'incomeOnly',
    };
    if (ratio && ratioKeys[ratio]) return ratioKeys[ratio];
    const funds = status.income_data?.funds_coverage;
    const expired = Boolean(funds?.valid_until && funds.valid_until < new Date().toISOString().slice(0, 10));
    if (funds?.assurance === 'MEDIUM' && funds.funds_band && !expired) {
        const fundsKeys: Record<string, string> = {
            covers_12m_plus: 'funds12',
            covers_6m: 'funds6',
            covers_3m: 'funds3',
            covers_under_3m: 'fundsUnder3',
            amount_only: 'fundsOnly',
            loan_approved: 'loanApproved',
        };
        return fundsKeys[funds.funds_band] ?? null;
    }
    return null;
}

/** Guarantor state as the screens describe it. Visale/Garantme set `verified`; a physical guarantor goes pending → submitted. */
export type GuarantorState = 'checked' | 'expired' | 'sent' | 'started' | 'none' | 'optional';

export function guarantorState(status: VerificationStatus | null): GuarantorState {
    if (!status) return 'optional';
    if (status.guarantor_status === 'verified') return 'checked';
    if (status.guarantor_status === 'expired') return 'expired';
    if (status.guarantor_status === 'submitted') return 'sent';
    if (status.guarantor_status === 'pending') return 'started';
    if (status.guarantor_type === 'none') return 'none';
    return 'optional';
}

/** Students are asked for a Visale certificate before income: with one, income is optional. */
export const guaranteeFirst = (user: { preferences?: { tenant?: { situation?: string } } | null } | null) =>
    user?.preferences?.tenant?.situation === 'student';

export function fullDate(iso: string, language: string): string {
    return new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`));
}

export function shortDate(iso: string | null | undefined, language: string): string {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long' }).format(d);
}
