'use client';

import AddressAutocomplete from '@/components/AddressAutocomplete';
import { OwnerQuestion } from '@/components/property/OwnerQuestion';
import { useLanguage } from '@/lib/LanguageContext';
import { Choice, Hint, inputClass, NumberField, YesNo } from './fields';
import { PasteAd } from './PasteAd';
import { PROPERTY_TYPES, type StepProps } from './types';

const round = 'flex h-12 w-12 items-center justify-center rounded-full border border-zinc-300 text-2xl hover:border-gold';

export default function HomeStep({ formData, updateFormData, homeId, byAgency }: StepProps & { homeId: string | null; byAgency: boolean }) {
    const { t } = useLanguage();
    const { property_type: type, bedrooms } = formData;
    const setBedrooms = (count: number) => updateFormData({ bedrooms: count, ...(count < 2 && { is_colocation: false }) });
    const bedroomsLabel = t('properties.new.steps.details.bedrooms');

    return (
        <div className="space-y-8">
            <PasteAd formData={formData} updateFormData={updateFormData} />
            <div className="space-y-3">
                <p className="text-sm font-semibold text-zinc-950">{t('properties.new.steps.geolocation.label')}</p>
                <AddressAutocomplete
                    onSelectAction={({ address, city, postal_code, lat, lng }) =>
                        updateFormData({ address_line1: address, city, postal_code, latitude: lat, longitude: lng })}
                    onChangeText={(address_line1) => updateFormData({ address_line1 })}
                    countryCode="fr"
                    initialValue={formData.address_line1}
                    variant="form"
                />
                <div className="grid grid-cols-[8rem_1fr] gap-3">
                    <label className="space-y-2 text-sm font-semibold text-zinc-950">
                        {t('properties.new.steps.geolocation.zip')}
                        <input id="zip-input" inputMode="numeric" value={formData.postal_code} onChange={(e) => updateFormData({ postal_code: e.target.value })} className={inputClass} />
                    </label>
                    <label className="space-y-2 text-sm font-semibold text-zinc-950">
                        {t('properties.new.steps.geolocation.city')}
                        <input id="city-input" value={formData.city} onChange={(e) => updateFormData({ city: e.target.value })} className={inputClass} />
                    </label>
                </div>
                <Hint>{t('properties.new.addressPrivate')}</Hint>
            </div>

            <Choice
                label={t('properties.new.type')}
                options={PROPERTY_TYPES.map((value) => ({ value: value as string, label: t(`properties.new.types.${value}`) }))}
                value={type}
                // A studio is one room with no separate bedroom.
                onChange={(value) => updateFormData(value === 'studio'
                    ? { property_type: value, bedrooms: 0, is_colocation: false }
                    : { property_type: value, ...(type === 'studio' && { bedrooms: 1 }) })}
            />

            <div className="grid gap-8 sm:grid-cols-2">
                <NumberField label={t('properties.new.surface')} unit="m²" value={formData.size_sqm || undefined} onChange={(size) => updateFormData({ size_sqm: size ?? 0 })}>
                    {formData.size_sqm > 0 && formData.size_sqm < 9 && <Hint alert>{t('properties.new.tooSmall')}</Hint>}
                </NumberField>
                {type !== 'studio' && (
                    <div className="space-y-2">
                        <p className="text-sm font-semibold text-zinc-950">{bedroomsLabel}</p>
                        <div className="flex items-center gap-4">
                            <button type="button" className={round} onClick={() => setBedrooms(Math.max(0, bedrooms - 1))} aria-label={t('properties.new.less', { label: bedroomsLabel })}>−</button>
                            <span aria-live="polite" className="w-8 text-center text-2xl font-bold text-zinc-950">{bedrooms}</span>
                            <button type="button" className={round} onClick={() => setBedrooms(bedrooms + 1)} aria-label={t('properties.new.more', { label: bedroomsLabel })}>+</button>
                        </div>
                    </div>
                )}
            </div>

            <YesNo label={t('properties.new.furnished')} value={formData.furnished} onChange={(furnished) => updateFormData({ furnished })} />
            {bedrooms > 1 && (
                <YesNo label={t('property.create.layout.colocationToggle')} value={formData.is_colocation} onChange={(is_colocation) => updateFormData({ is_colocation })} />
            )}
            {/* An agency names its client in the lease. */}
            {!byAgency && <OwnerQuestion homeId={homeId} value={formData.owner} onChange={(owner) => updateFormData({ owner })} />}
        </div>
    );
}
