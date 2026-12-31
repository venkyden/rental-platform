'use client';

import { useEffect, useRef, useState } from 'react';
import EnergyLookup from '@/components/EnergyLookup';
import { BioField } from '@/components/profile/BioField';
import { Card } from '@/components/ui/Card';
import { useLanguage } from '@/lib/LanguageContext';
import { useDescriptionDraft } from '@/lib/useDescriptionDraft';
import { Hint, inputClass, NumberField, Tick } from './fields';
import type { StepProps } from './types';

interface Props extends StepProps {
    title: string;
    /** null when the landlord already has a presentation. */
    bio: string | null;
    onBio: (bio: string) => void;
    declared: boolean;
    onDeclared: (declared: boolean) => void;
}

export default function PublishStep({ formData, updateFormData, title, bio, onBio, declared, onDeclared }: Props) {
    const { t, language } = useLanguage();
    const { draft, drafting } = useDescriptionDraft();
    const [byHand, setByHand] = useState(!!formData.dpe_rating);
    const drafted = useRef(false);

    const suggest = async () => {
        const text = await draft({ ...formData, furnished: !!formData.furnished }, language === 'en' ? 'en' : 'fr', formData.description);
        if (text !== null) updateFormData({ description: text });
    };
    // An empty page is the hardest part: a first text, from the answers, to read again and change.
    useEffect(() => {
        if (drafted.current || formData.description.trim()) return;
        drafted.current = true;
        suggest();
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
    }, []);

    return (
        <div className="space-y-8">
            <section id="ad-text" className="space-y-5 scroll-mt-28">
                <label className="block space-y-2 text-sm font-semibold text-zinc-950">
                    {t('properties.new.adTitle')}
                    <input value={title} maxLength={200} onChange={(e) => updateFormData({ title: e.target.value })} className={`${inputClass} font-normal`} />
                </label>
                <label className="block space-y-2 text-sm font-semibold text-zinc-950">
                    {t('properties.new.steps.narrative.label')}
                    <textarea
                        rows={7} value={formData.description} aria-busy={drafting} placeholder={drafting ? t('properties.new.drafting') : ''}
                        onChange={(e) => updateFormData({ description: e.target.value })} className={`${inputClass} py-3 font-normal`}
                    />
                </label>
                <button type="button" onClick={suggest} disabled={drafting} className="min-h-11 text-sm font-semibold text-gold-text underline underline-offset-4 disabled:opacity-50">
                    {t(drafting ? 'properties.new.drafting' : 'properties.new.steps.narrative.aiSuggest')}
                </button>
            </section>

            <Card id="energy" className="scroll-mt-28 space-y-4 !p-5">
                <h3 className="text-xl text-zinc-950">{t('properties.new.steps.details.energyProtocol')}</h3>
                <EnergyLookup onFound={(found) => { updateFormData(found); setByHand(true); }} />
                {!byHand && (
                    <button type="button" onClick={() => setByHand(true)} className="min-h-11 text-sm font-semibold text-gold-text underline underline-offset-4">{t('properties.new.byHand')}</button>
                )}
                {byHand && (
                    <div className="space-y-5">
                        <div className="flex flex-wrap gap-2">
                            {['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((letter) => (
                                <button
                                    key={letter} type="button" aria-label={t('properties.new.dpeClass', { letter })} aria-pressed={formData.dpe_rating === letter}
                                    onClick={() => updateFormData({ dpe_rating: letter, dpe_number: undefined })}
                                    className={`h-12 w-12 rounded-2xl border text-lg font-bold ${formData.dpe_rating === letter ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white text-zinc-800 hover:border-gold'}`}
                                >
                                    {letter}
                                </button>
                            ))}
                        </div>
                        <div className="grid gap-5 sm:grid-cols-2">
                            <NumberField label={t('property.create.details.dpeValue')} value={formData.dpe_value} onChange={(value) => updateFormData({ dpe_value: value === undefined ? undefined : Math.round(value) })} />
                            <NumberField label={t('property.create.details.gesValue')} value={formData.ges_value} onChange={(value) => updateFormData({ ges_value: value === undefined ? undefined : Math.round(value) })} />
                        </div>
                    </div>
                )}
                {formData.dpe_rating === 'G' && <Hint alert>{t('property.create.dpe.decenceG')}</Hint>}
            </Card>

            {bio !== null && (
                <div id="presentation" className="scroll-mt-28">
                    <BioField value={bio} onChange={onBio} label={t('property.request.bio')} example={t('properties.new.bioExample')} />
                </div>
            )}

            <section id="declarations" className="scroll-mt-28 space-y-4">
                <Tick checked={formData.natural_risks_compliant} onChange={(natural_risks_compliant) => updateFormData({ natural_risks_compliant })}>
                    {t('properties.new.steps.pricing.naturalRisksDesc')}
                </Tick>
                <Tick checked={declared} onChange={onDeclared}>{t('properties.new.steps.review.declaration')}</Tick>
            </section>
        </div>
    );
}
