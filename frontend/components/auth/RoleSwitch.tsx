'use client';

import { useId } from 'react';
import { motion } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';

export type AccountRole = 'tenant' | 'landlord';

/**
 * The landing's two-option pill ("Moving to France" / "Letting a place") with
 * the dark sliding thumb, used to pick who an account is for. Two toggle
 * buttons in a labelled group; the pressed one carries aria-pressed.
 */
export default function RoleSwitch({
    value,
    onChange,
    label,
    disabled = false,
}: {
    value: AccountRole | null;
    onChange: (role: AccountRole) => void;
    label: string;
    disabled?: boolean;
}) {
    const { t } = useLanguage();
    // One thumb id per instance, so two switches never animate into each other.
    const thumbId = `role-thumb-${useId()}`;
    const options: { id: AccountRole; label: string }[] = [
        { id: 'tenant', label: t('landing.home.switch.tenant', undefined, 'Moving to France') },
        { id: 'landlord', label: t('landing.home.switch.landlord', undefined, 'Letting a place') },
    ];

    return (
        <div role="group" aria-label={label} className="inline-flex max-w-full rounded-full border border-zinc-200 bg-white p-1 shadow-sm">
            {options.map((o) => {
                const on = value === o.id;
                return (
                    <button
                        key={o.id}
                        type="button"
                        aria-pressed={on}
                        disabled={disabled}
                        onClick={() => onChange(o.id)}
                        className="relative min-h-11 rounded-full px-4 py-2.5 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 disabled:opacity-60 sm:px-5 sm:text-sm"
                    >
                        {on && (
                            <motion.span
                                layoutId={thumbId}
                                className="absolute inset-0 rounded-full bg-zinc-950"
                                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                            />
                        )}
                        <span className={`relative ${on ? 'text-white' : 'text-zinc-600'}`}>{o.label}</span>
                    </button>
                );
            })}
        </div>
    );
}
