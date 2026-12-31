import { useLanguage } from '@/lib/LanguageContext';
import type { Answer, LeaseField } from './leaseFields';

export const inputClass = 'mt-1.5 block min-h-11 w-full !rounded-2xl border border-zinc-300 bg-white px-4 py-2.5 text-base text-zinc-950 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold aria-[invalid=true]:border-rose-600';

/** One question of the lease, with its short explanation when there is one. */
export function LeaseQuestion({ field, value, wrong, onChange, idPrefix = 'lease' }: {
    idPrefix?: string; field: LeaseField; value: Answer; wrong: boolean; onChange: (value: Answer) => void;
}) {
    const { t } = useLanguage();
    const label = t(`leaseForm.fields.${field.label ?? field.name}`);
    const hint = t(`leaseForm.hints.${field.label ?? field.name}`, undefined, ' ').trim();
    const id = `${idPrefix}-${field.name}`;
    const shared = {
        id, 'aria-invalid': wrong, 'aria-describedby': hint ? `${id}-hint` : undefined,
        required: !field.optional, className: inputClass,
    };

    if (field.kind === 'yes') {
        return (
            <label className="flex min-h-11 cursor-pointer items-start gap-3 sm:col-span-2">
                <input id={id} type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)}
                    aria-describedby={shared['aria-describedby']} className="mt-1 h-5 w-5 flex-none accent-gold-ink" />
                <span>
                    <span className="font-semibold text-zinc-950">{label}</span>
                    {hint && <span id={`${id}-hint`} className="mt-0.5 block text-sm">{hint}</span>}
                </span>
            </label>
        );
    }

    const text = String(value ?? '');
    return (
        <div className={field.kind === 'long' ? 'sm:col-span-2' : ''}>
            <label htmlFor={id} className="font-semibold text-zinc-950">
                {label}{field.optional && <span className="font-normal text-zinc-600"> ({t('leaseForm.optional')})</span>}
            </label>
            {field.kind === 'choice' && (
                <select {...shared} value={text} onChange={(e) => onChange(e.target.value)}>
                    <option value="" disabled>{t('leaseForm.choose')}</option>
                    {field.choices!.map((c) => (
                        <option key={c} value={c}>{field.asIs ? c : field.name === 'room' ? t('property.create.layout.bedroomTitle', { number: c }) : t(`leaseForm.choices.${c}`)}</option>
                    ))}
                </select>
            )}
            {field.kind === 'long' && <textarea {...shared} rows={3} maxLength={500} value={text} onChange={(e) => onChange(e.target.value)} />}
            {(field.kind === 'text' || field.kind === 'date') && (
                <input {...shared} type={field.kind} maxLength={field.kind === 'text' ? 500 : undefined} value={text}
                    onChange={(e) => onChange(e.target.value)} />
            )}
            {field.kind === 'number' && (
                <input {...shared} type="number" inputMode="decimal" min={0} step="any" value={text}
                    onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))} />
            )}
            {hint && <p id={`${id}-hint`} className="mt-1.5 text-sm">{hint}</p>}
        </div>
    );
}
