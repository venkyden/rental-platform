'use client';

import { useLanguage } from '@/lib/LanguageContext';
import { euros } from '@/lib/format';
import { FEE_CAPS, INVENTORY_CAP, maxFee, type AgencyFeeInputs, type FeeZone } from '@/lib/agencyFees';

const box = 'w-full rounded-2xl border-none bg-zinc-50 p-4 text-lg font-semibold';

/** What the agency charges the tenant. The law caps it and makes the listing show it. */
export function AgencyFees({ fees, size, onChange }: { fees: AgencyFeeInputs; size: number; onChange: (change: AgencyFeeInputs) => void }) {
    const { t, language } = useLanguage();
    const zone = fees.agency_fee_zone;

    const amount = (name: 'agency_fee' | 'agency_inventory_fee', cap: number | undefined) => {
        const limit = cap === undefined ? undefined : maxFee(cap, size);
        const over = limit !== undefined && (fees[name] ?? 0) > limit;
        return (
            <div className="space-y-2">
                <label htmlFor={name} className="text-sm font-semibold text-zinc-700">{t(`agency.fees.${name}`)}</label>
                <input
                    id={name} type="number" min={0} step="0.01" inputMode="decimal" className={box} value={fees[name] ?? ''}
                    aria-invalid={over || undefined} aria-describedby={`${name}-limit`}
                    onChange={(e) => onChange({ [name]: e.target.value === '' ? undefined : Number(e.target.value) })}
                />
                <p id={`${name}-limit`} role={over ? 'alert' : undefined} className={`text-sm ${over ? 'font-semibold text-rose-700' : 'text-zinc-600'}`}>
                    {limit === undefined ? t('agency.fees.pickZone') : t(over ? 'agency.fees.over' : 'agency.fees.limit', { amount: euros(limit, language) })}
                </p>
            </div>
        );
    };

    return (
        <fieldset className="space-y-5 rounded-[1.75rem] border border-zinc-200 p-6">
            <legend className="px-2 text-lg font-semibold text-zinc-950">{t('agency.fees.title')}</legend>
            <p className="text-sm text-zinc-600">{t('agency.fees.intro')}</p>
            <div className="space-y-2">
                <label htmlFor="agency_fee_zone" className="text-sm font-semibold text-zinc-700">{t('agency.fees.zone')}</label>
                <select id="agency_fee_zone" className={box} value={zone ?? ''} onChange={(e) => onChange({ agency_fee_zone: (e.target.value || undefined) as FeeZone | undefined })}>
                    <option value="">{t('agency.fees.choose')}</option>
                    {(Object.keys(FEE_CAPS) as FeeZone[]).map((z) => <option key={z} value={z}>{t(`agency.fees.zones.${z}`)}</option>)}
                </select>
                <a href="https://www.service-public.gouv.fr/particuliers/vosdroits/F375" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-gold-text underline underline-offset-4">
                    {t('agency.fees.findZone')}
                </a>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
                {amount('agency_fee', zone && FEE_CAPS[zone])}
                {amount('agency_inventory_fee', INVENTORY_CAP)}
            </div>
        </fieldset>
    );
}
