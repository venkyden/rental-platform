'use client';

import { useId } from 'react';
import { useLanguage } from '@/lib/LanguageContext';

/** The server's rule (backend/app/models/schemas.py); it also refuses contact details. */
export const bioIsValid = (bio: string) => bio.trim().length >= 40 && bio.trim().length <= 300;

interface Props {
    value: string;
    onChange: (bio: string) => void;
    label: string;
    example: string;
}

/** The short presentation, asked for once, where it is first needed. */
export function BioField({ value, onChange, label, example }: Props) {
    const { t } = useLanguage();
    const id = useId();
    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-semibold text-zinc-950">{label}</label>
            <textarea
                id={id} aria-describedby={`${id}-help`} value={value} onChange={(e) => onChange(e.target.value)} rows={3} maxLength={300} placeholder={example}
                className="w-full rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-base text-zinc-950 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/40"
            />
            <p id={`${id}-help`} className="flex justify-between gap-4 text-[13px] text-zinc-600">
                <span>{t('property.request.bioHelp')}</span>
                <span className="shrink-0">{value.trim().length}/300</span>
            </p>
        </div>
    );
}
