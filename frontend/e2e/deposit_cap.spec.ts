import { test, expect } from '@playwright/test';
import { maxDeposit, rentExcludingCharges } from '../lib/deposit';

/**
 * The deposit cap is on rent excluding charges (loi 89-462 art. 22 / 25-6).
 * Pure functions, so these run without a browser.
 */
test.describe('deposit cap', () => {
    test('unfurnished, charges on top: one month of the rent alone', () => {
        expect(maxDeposit({ monthly_rent: 800, charges: 100, charges_included: false, furnished: false })).toBe(800);
    });

    test('furnished, charges on top: two months of the rent alone, not of rent plus charges', () => {
        expect(maxDeposit({ monthly_rent: 800, charges: 100, charges_included: false, furnished: true })).toBe(1600);
    });

    test('charges included in the rent are taken out before applying the cap', () => {
        expect(rentExcludingCharges({ monthly_rent: 900, charges: 100, charges_included: true, furnished: false })).toBe(800);
        expect(maxDeposit({ monthly_rent: 900, charges: 100, charges_included: true, furnished: true })).toBe(1600);
    });

    test('charges larger than the rent never make the cap negative', () => {
        expect(maxDeposit({ monthly_rent: 50, charges: 100, charges_included: true, furnished: false })).toBe(0);
    });

    test('missing charges count as zero', () => {
        expect(maxDeposit({ monthly_rent: 700, charges_included: true, furnished: false })).toBe(700);
    });

    test('cents never leak floating-point noise into the cap', () => {
        expect(rentExcludingCharges({ monthly_rent: 555.55, charges: 55.55, charges_included: true, furnished: false })).toBe(500);
        expect(maxDeposit({ monthly_rent: 555.55, charges: 55.55, charges_included: true, furnished: true })).toBe(1000);
        expect(maxDeposit({ monthly_rent: 333.33, charges_included: false, furnished: true })).toBe(666.66);
    });
});
