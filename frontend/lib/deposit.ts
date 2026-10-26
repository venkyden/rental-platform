/**
 * Legal deposit cap for a listing (loi n° 89-462, art. 22 and 25-6).
 *
 * The cap is a number of months of rent EXCLUDING charges: one month for an
 * unfurnished home, two for a furnished (or student) one. A bail mobilité allows
 * no deposit; that is enforced when the lease is generated, since a listing has
 * no lease type. Mirrors backend app/services/french_compliance.py and
 * app/services/lease_rules.py.
 */

export interface DepositInputs {
    monthly_rent: number;
    charges?: number;
    charges_included: boolean;
    furnished: boolean;
}

/** Rent excluding charges. A charges-included rent has the charges taken out. */
export function rentExcludingCharges({ monthly_rent, charges, charges_included }: DepositInputs): number {
    const rent = monthly_rent || 0;
    return charges_included ? Math.max(0, rent - (charges || 0)) : rent;
}

export function depositCapMonths(furnished: boolean): number {
    return furnished ? 2 : 1;
}

export function maxDeposit(inputs: DepositInputs): number {
    return rentExcludingCharges(inputs) * depositCapMonths(inputs.furnished);
}
