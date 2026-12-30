/**
 * What an agency's advert must say about money: its fees and how the charges are paid.
 * The highest fees an agency may charge a tenant, € per m² of living space, tax included
 * (loi 89-462 art. 5, décret 2014-890, figures in force since 1 January 2026).
 * Mirrors backend app/services/agency_rules.py, which decides.
 */
export const FEE_CAPS = { tres_tendue: 12.1, tendue: 10.09, autre: 8.07 } as const;
export const INVENTORY_CAP = 3.03;
export type FeeZone = keyof typeof FEE_CAPS;

export interface AgencyFeeInputs {
    agency_fee_zone?: FeeZone;
    agency_fee?: number;
    agency_inventory_fee?: number;
    charges_mode?: ChargesMode;
}

export const CHARGES_MODES = ['provisions', 'forfait', 'reel'] as const;
export type ChargesMode = typeof CHARGES_MODES[number];

export interface AdvertHome { size_sqm: number; charges?: number; furnished: boolean; is_colocation?: boolean }

/** Rounded down to the cent: a cent more would be over the limit. */
export function maxFee(perSquareMetre: number, size: number): number {
    return Math.floor(perSquareMetre * (size || 0) * 100 + 1e-6) / 100;
}

function feesAreValid(fees: AgencyFeeInputs, size: number): boolean {
    const { agency_fee_zone: zone, agency_fee: fee, agency_inventory_fee: inventory } = fees;
    return !!zone && fee !== undefined && inventory !== undefined
        && fee >= 0 && inventory >= 0 && fee <= maxFee(FEE_CAPS[zone], size) && inventory <= maxFee(INVENTORY_CAP, size);
}

/** Why this charges answer can't be right, as an i18n key, or null. */
export function chargesProblem({ charges_mode: mode }: AgencyFeeInputs, home: AdvertHome): string | null {
    if (!mode) return 'agency.errors.agency_charges_missing';
    if (mode === 'reel' && home.charges) return 'agency.errors.agency_charges_not_monthly';
    if (mode === 'forfait' && !home.furnished && !home.is_colocation) return 'agency.errors.agency_charges_fixed_unfurnished';
    return null;
}

/** What still stops the agency from moving on, as an i18n key, or null. */
export function advertProblem(fees: AgencyFeeInputs, home: AdvertHome): string | null {
    return feesAreValid(fees, home.size_sqm) ? chargesProblem(fees, home) : 'agency.fees.toFill';
}
