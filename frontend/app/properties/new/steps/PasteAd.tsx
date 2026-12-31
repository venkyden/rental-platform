'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { readAd, type AdFacts } from '@/lib/adText';
import { euros, localeOf } from '@/lib/format';
import { useLanguage } from '@/lib/LanguageContext';
import { Hint, inputClass } from './fields';
import type { StepProps } from './types';

/** The landlord's own advert, pasted: the form fills itself in, and says what it took. */
export function PasteAd({ formData, updateFormData }: StepProps) {
    const { t, language } = useLanguage();
    const [text, setText] = useState('');
    const [facts, setFacts] = useState<AdFacts | null>(null);

    const fill = (ad: string) => {
        const { trimmed, city, postal_code, ...answers } = readAd(ad);
        const read = {
            ...answers,
            // An address already chosen stays: the ad knows only the town.
            ...(!formData.address_line1 && city && { city, postal_code }),
        };
        const { description, ...rest } = read;
        setFacts({ ...read, trimmed });
        if (!Object.keys(rest).length) return; // some other text, pasted by mistake
        updateFormData({ ...rest, description, ...((read.bedrooms ?? formData.bedrooms) < 2 && { is_colocation: false }) });
    };

    const yesNo = (value: boolean) => t(value ? 'common.yes' : 'common.no');
    const money = (value: number) => euros(value, language);
    const lines: [string, string | undefined][] = facts ? [
        ['properties.new.steps.geolocation.city', facts.city && `${facts.postal_code} ${facts.city}`],
        ['properties.new.type', facts.property_type && t(`properties.new.types.${facts.property_type}`)],
        ['properties.new.surface', facts.size_sqm && `${facts.size_sqm.toLocaleString(localeOf(language))} m²`],
        ['properties.new.steps.details.bedrooms', facts.bedrooms ? String(facts.bedrooms) : undefined],
        ['properties.new.furnished', facts.furnished === undefined ? undefined : yesNo(facts.furnished)],
        ['properties.new.steps.pricing.monthlyRent', facts.monthly_rent && money(facts.monthly_rent)],
        ['property.create.pricing.charges', facts.charges === undefined ? undefined : money(facts.charges)],
        ['properties.new.chargesIncluded', facts.charges_included === undefined ? undefined : yesNo(facts.charges_included)],
        ['property.create.pricing.deposit', facts.deposit && money(facts.deposit)],
        ['properties.new.availableFrom', facts.available_from && new Date(`${facts.available_from}T12:00`).toLocaleDateString(localeOf(language))],
        ['properties.new.steps.details.energyProtocol', facts.dpe_rating],
    ].filter((line): line is [string, string] => !!line[1]) : [];

    return (
        <details className="rounded-[1.75rem] border border-zinc-200 bg-white p-5">
            <summary className="min-h-11 cursor-pointer py-2 text-base font-semibold text-gold-text">{t('properties.new.paste.title')}</summary>
            <div className="mt-3 space-y-4">
                <label className="block space-y-2 text-sm font-semibold text-zinc-950">
                    {t('properties.new.paste.label')}
                    <textarea
                        rows={6} value={text} maxLength={10000} className={`${inputClass} py-3 font-normal`}
                        onChange={(e) => setText(e.target.value)}
                        // Filled in at once: nothing else to press.
                        onPaste={(e) => {
                            if (text) return;
                            e.preventDefault();
                            const ad = e.clipboardData.getData('text/plain');
                            setText(ad.slice(0, 10000));
                            fill(ad);
                        }}
                    />
                </label>
                <Hint>{t('properties.new.paste.help')}</Hint>
                <Button variant="secondary" disabled={!text.trim()} onClick={() => fill(text)}>{t('properties.new.paste.fill')}</Button>
                <div role="status" className="space-y-3 text-sm text-zinc-700 empty:hidden">
                    {facts && lines.length === 0 && t('properties.new.paste.nothing')}
                    {lines.length > 0 && (
                        <>
                            <p className="font-semibold text-zinc-950">{t('properties.new.paste.found')}</p>
                            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
                                {lines.map(([label, value]) => (
                                    <div key={label} className="contents"><dt>{t(label)}</dt><dd className="font-semibold text-zinc-950">{value}</dd></div>
                                ))}
                            </dl>
                            <p>{t('properties.new.paste.check')}</p>
                            {facts?.trimmed && <p>{t('properties.new.paste.trimmed')}</p>}
                        </>
                    )}
                </div>
            </div>
        </details>
    );
}
