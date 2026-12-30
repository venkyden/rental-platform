
import Link from 'next/link';
import { PROPERTY_TYPES, PropertyFormData, TFn } from './types';

interface Props {
    formData: PropertyFormData;
    updateFormData: (u: Partial<PropertyFormData>) => void;
    t: TFn;
    bioMissing: boolean;
}

export default function Step1Identity({ formData, updateFormData, t, bioMissing }: Props) {
    return (
        <div className="space-y-10">
            {bioMissing && (
                <p className="p-6 rounded-2xl bg-zinc-50 text-sm text-zinc-600">
                    {t('properties.new.bioNeeded')}{' '}
                    <Link href="/profile?returnTo=%2Fproperties%2Fnew" className="font-bold text-zinc-900 underline">
                        {t('properties.new.bioLink')}
                    </Link>
                </p>
            )}
            <div className="space-y-6">
                <label className="text-xs font-black uppercase tracking-[0.4em] text-zinc-400">
                    {t('properties.new.steps.identity.label')}
                </label>
                <input
                    type="text"
                    value={formData.title}
                    maxLength={200}
                    onChange={(e) => updateFormData({ title: e.target.value })}
                    placeholder={t('properties.new.steps.identity.titlePlaceholder')}
                    className="w-full bg-transparent text-2xl sm:text-3xl font-black tracking-tighter text-zinc-900 placeholder:text-zinc-200 border-none focus:ring-0"
                />
            </div>
            <div className="grid grid-cols-2 gap-8">
                {PROPERTY_TYPES.map((type) => (
                    <button
                        key={type}
                        // A studio is one room with no separate bedroom.
                        onClick={() => updateFormData(type === 'studio'
                            ? { property_type: type, bedrooms: 0, rooms_count: 1, room_details: [] }
                            : { property_type: type, ...(formData.property_type === 'studio' && { bedrooms: 1 }) })}
                        aria-pressed={formData.property_type === type}
                        className={`p-8 rounded-[2.5rem] border-2 transition-all text-left group ${
                            formData.property_type === type
                                ? 'bg-zinc-900 border-zinc-900 shadow-2xl'
                                : 'border-zinc-100 hover:border-zinc-300'
                        }`}
                    >
                        <div className={`text-xl font-black ${
                            formData.property_type === type ? 'text-white' : 'text-zinc-900'
                        }`}>
                            {t(`properties.new.types.${type}`)}
                        </div>
                    </button>
                ))}
            </div>
        </div>
    );
}
