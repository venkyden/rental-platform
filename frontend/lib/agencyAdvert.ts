import type { ChargesMode } from './agencyFees';
import { rentExcludingCharges } from './deposit';
import { euros } from './format';
import type { Language } from './i18n';

interface AgencyAdvert {
    monthly_rent: number;
    charges?: number;
    charges_included?: boolean;
    charges_mode?: ChargesMode | null;
    complement_de_loyer?: number;
    agency_fee?: string | null;
    agency_inventory_fee?: string | null;
    furnished: boolean;
    furnished_missing?: string[];
}

/** The money lines the law asks of a professional's rental advert (arrêté du 10 janvier 2017, art. 4). */
export function agencyPriceRows(home: AgencyAdvert, t: (key: string) => string, language: Language): { label: string; value: string }[] {
    const money = (amount: number | string | null | undefined) => amount == null ? t('property.price.notGiven') : euros(amount, language);
    const rent = rentExcludingCharges({ ...home, monthly_rent: Number(home.monthly_rent), charges: Number(home.charges ?? 0), charges_included: !!home.charges_included });
    const total = home.agency_fee == null || home.agency_inventory_fee == null ? null : Number(home.agency_fee) + Number(home.agency_inventory_fee);
    const furnished = home.furnished && !home.furnished_missing?.length; // as in the search
    return [
        { label: t('agency.listing.furnished'), value: t(furnished ? 'common.yes' : 'common.no') },
        { label: t('agency.listing.rent'), value: money(rent) },
        ...(Number(home.complement_de_loyer) > 0 ? [{ label: t('agency.listing.supplement'), value: money(home.complement_de_loyer) }] : []),
        { label: t('property.price.charges'), value: money(home.charges_mode === 'reel' ? 0 : home.charges) },
        { label: t('agency.listing.chargesMode'), value: t(home.charges_mode ? `leaseForm.choices.${home.charges_mode}` : 'property.price.notGiven') },
        { label: t('agency.listing.fee'), value: money(total) },
        { label: t('agency.listing.inventoryFee'), value: money(home.agency_inventory_fee) },
    ];
}
