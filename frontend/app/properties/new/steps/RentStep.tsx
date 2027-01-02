'use client';

import { AgencyFees } from '@/components/agency/AgencyFees';
import { DepositDue } from '@/components/property/DepositDue';
import { maxDeposit, rentExcludingCharges } from '@/lib/deposit';
import { euros } from '@/lib/format';
import { useLanguage } from '@/lib/LanguageContext';
import { isAgencyAccount } from '@/lib/roles';
import { useAuth } from '@/lib/useAuth';
import { Hint, inputClass, NumberField, YesNo } from './fields';
import RentControl from './RentControl';
import RoomFields from './RoomFields';
import type { StepProps } from './types';

export default function RentStep({ formData, updateFormData }: StepProps) {
    const { t, language } = useLanguage();
    const { user } = useAuth();
    const home = { ...formData, furnished: !!formData.furnished, charges_included: !!formData.charges_included };
    const rent = rentExcludingCharges(home);
    const limit = maxDeposit(home);

    return (
        <div className="space-y-8">
            <div className="grid gap-8 sm:grid-cols-2">
                <NumberField
                    label={t(formData.is_colocation ? 'properties.new.rentPerRoom' : 'properties.new.steps.pricing.monthlyRent')} unit="€"
                    value={formData.monthly_rent || undefined} onChange={(value) => updateFormData({ monthly_rent: value ?? 0 })}
                />
                <NumberField label={t('property.create.pricing.charges')} unit="€" value={formData.charges} onChange={(charges) => updateFormData({ charges })} />
            </div>
            <YesNo label={t('properties.new.chargesIncluded')} value={formData.charges_included} onChange={(charges_included) => updateFormData({ charges_included })}>
                {formData.monthly_rent > 0 && formData.charges_included !== undefined && (
                    <Hint>{t('properties.new.tenantPays', { total: euros(rent + (formData.charges ?? 0), language), rent: euros(rent, language) })}</Hint>
                )}
            </YesNo>

            <div className="grid gap-8 sm:grid-cols-2">
                <NumberField label={t('property.create.pricing.deposit')} unit="€" value={formData.deposit} onChange={(deposit) => updateFormData({ deposit })}>
                    {rent > 0 && (
                        <>
                            <button type="button" onClick={() => updateFormData({ deposit: rent })} className="min-h-11 rounded-full border border-zinc-300 px-4 text-sm font-semibold hover:border-gold">
                                {t('property.create.pricing.preset1mHC', { amount: euros(rent, language) })}
                            </button>
                            <Hint alert={(formData.deposit ?? 0) > limit}>{t('properties.new.depositLimit', { amount: euros(limit, language) })}</Hint>
                        </>
                    )}
                </NumberField>
                {!formData.is_colocation && (
                    <label className="block space-y-2 text-sm font-semibold text-zinc-950">
                        {t('properties.new.availableFrom')}
                        <input type="date" value={formData.available_from ?? ''} onChange={(e) => updateFormData({ available_from: e.target.value || undefined })} className={inputClass} />
                        <span className="block font-normal text-zinc-600">{t('properties.new.availableNow')}</span>
                    </label>
                )}
            </div>

            {(formData.deposit ?? 0) > 0 && <DepositDue value={formData.deposit_due} onChange={(deposit_due) => updateFormData({ deposit_due })} />}
            {formData.is_colocation && <RoomFields formData={formData} updateFormData={updateFormData} />}
            {isAgencyAccount(user) && <AgencyFees fees={formData} home={home} onChange={updateFormData} />}
            <RentControl formData={formData} updateFormData={updateFormData} />
        </div>
    );
}
