'use client';

import { useState } from 'react';
import { useLanguage } from '@/lib/LanguageContext';
import { Hint, inputClass, NumberField, YesNo } from './fields';
import type { StepProps } from './types';

const NONE = { loyer_reference: undefined, loyer_reference_majore: undefined, complement_de_loyer: undefined, complement_de_loyer_justification: undefined };

/** Asked everywhere, because the list of cities with rent control changes; detailed only where it applies. */
export default function RentControl({ formData, updateFormData }: StepProps) {
    const { t } = useLanguage();
    const [applies, setApplies] = useState<boolean | undefined>(formData.loyer_reference_majore !== undefined || undefined);
    const perSqm = formData.size_sqm ? formData.monthly_rent / formData.size_sqm : 0;
    const limit = formData.loyer_reference_majore;
    const over = limit !== undefined && perSqm > limit;

    return (
        <div className="space-y-5">
            <YesNo label={t('properties.new.rentControl')} value={applies} onChange={(yes) => { setApplies(yes); if (!yes) updateFormData(NONE); }}>
                <Hint>{t('properties.new.rentControlHelp')}</Hint>
            </YesNo>
            {applies && (
                <div className="grid gap-5 sm:grid-cols-2">
                    <NumberField label={t('properties.new.steps.pricing.loyerReferenceLabel')} value={formData.loyer_reference} onChange={(loyer_reference) => updateFormData({ loyer_reference })} />
                    <NumberField label={t('properties.new.steps.pricing.loyerReferenceMajoreLabel')} value={limit} onChange={(loyer_reference_majore) => updateFormData({ loyer_reference_majore })} />
                </div>
            )}
            {applies && over && (
                <>
                    <Hint alert>{t('properties.new.steps.pricing.rentControlWarning', { rentPerSqm: perSqm.toFixed(2), maxRentPerSqm: limit.toFixed(2) })}</Hint>
                    <NumberField label={t('properties.new.steps.pricing.complementLoyerLabel')} value={formData.complement_de_loyer} onChange={(complement_de_loyer) => updateFormData({ complement_de_loyer })} />
                    <label className="block space-y-2 text-sm font-semibold text-zinc-950">
                        {t('properties.new.steps.pricing.complementLoyerJustificationLabel')}
                        <textarea
                            rows={3} className={`${inputClass} py-3 font-normal`} value={formData.complement_de_loyer_justification ?? ''}
                            placeholder={t('properties.new.steps.pricing.complementLoyerJustificationPlaceholder')}
                            onChange={(e) => updateFormData({ complement_de_loyer_justification: e.target.value })}
                        />
                    </label>
                </>
            )}
        </div>
    );
}
