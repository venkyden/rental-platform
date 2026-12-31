'use client';

import { useId, type ReactNode } from 'react';
import { useLanguage } from '@/lib/LanguageContext';

export const inputClass = 'min-h-12 w-full rounded-2xl border border-zinc-300 bg-white px-4 text-base text-zinc-950 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/40 disabled:bg-zinc-100 disabled:text-zinc-500';

export function Hint({ children, alert }: { children: ReactNode; alert?: boolean }) {
    return <p role={alert ? 'alert' : undefined} className={`text-sm ${alert ? 'font-semibold text-rose-700' : 'text-zinc-600'}`}>{children}</p>;
}

interface NumberProps {
    label: string;
    value: number | undefined;
    onChange: (value: number | undefined) => void;
    unit?: string;
    /** Distinguishes fields with the same label, e.g. "Chambre 2 : Surface". */
    name?: string;
    children?: ReactNode;
}

/** A number with its unit. Empty stays empty: nothing is filled in for the landlord. */
export function NumberField({ label, value, onChange, unit, name, children }: NumberProps) {
    const id = useId();
    return (
        <div className="space-y-2">
            <label htmlFor={id} className="block text-sm font-semibold text-zinc-950">{label}</label>
            <div className="relative">
                <input
                    id={id} type="number" min={0} step="0.01" inputMode="decimal" value={value || value === 0 ? value : ''}
                    aria-label={name ? `${name} : ${label}` : undefined}
                    onChange={(e) => onChange(e.target.value === '' ? undefined : Math.max(0, Number(e.target.value)))}
                    className={`${inputClass} ${unit ? 'pr-14' : ''}`}
                />
                {unit && <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-zinc-600">{unit}</span>}
            </div>
            {children}
        </div>
    );
}

interface ChoiceProps<T> {
    label: string;
    options: { value: T; label: string }[];
    value: T | undefined;
    onChange: (value: T) => void;
    name?: string;
    children?: ReactNode;
}

/** One answer among a few, each a tap away. */
export function Choice<T extends string | boolean>({ label, options, value, onChange, name, children }: ChoiceProps<T>) {
    return (
        <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-zinc-950">{name && <span className="sr-only">{name} : </span>}{label}</legend>
            <div className="flex flex-wrap gap-2">
                {options.map((option) => (
                    <button
                        key={String(option.value)}
                        type="button"
                        aria-pressed={value === option.value}
                        onClick={() => onChange(option.value)}
                        className={`min-h-12 rounded-full border px-5 text-[15px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${value === option.value ? 'border-ink bg-ink text-white' : 'border-zinc-300 bg-white text-zinc-800 hover:border-gold'}`}
                    >
                        {option.label}
                    </button>
                ))}
            </div>
            {children}
        </fieldset>
    );
}

export function YesNo(props: Omit<ChoiceProps<boolean>, 'options'>) {
    const { t } = useLanguage();
    return <Choice {...props} options={[{ value: true, label: t('common.yes') }, { value: false, label: t('common.no') }]} />;
}

export function Tick({ checked, onChange, children }: { checked: boolean; onChange: (checked: boolean) => void; children: ReactNode }) {
    return (
        <label className="flex cursor-pointer items-start gap-3 text-[15px] text-zinc-700">
            <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-zinc-900" />
            <span>{children}</span>
        </label>
    );
}
