
import { PropertyFormData, TFn } from './types';
import { useLanguage } from '@/lib/LanguageContext';
import { euros, localeOf } from '@/lib/format';

interface Props {
    formData: PropertyFormData;
    t: TFn;
    declared: boolean;
    setDeclared: (v: boolean) => void;
    loading: boolean;
    onSubmit: () => void;
    onBack: () => void;
}

export default function Step8Review({ formData, t, declared, setDeclared, loading, onSubmit, onBack }: Props) {
    const { language } = useLanguage();
    return (
        <div className="space-y-10">
            <div className="glass-card !p-12 rounded-[4rem] border-zinc-100 space-y-8">
                <h3 className="text-3xl font-black uppercase tracking-tighter italic">
                    {t('properties.new.steps.review.title')}
                </h3>
                <div className="space-y-4">
                    <div className="flex justify-between items-center py-4 border-b border-zinc-100">
                        <span className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                            {t('properties.new.steps.review.asset')}
                        </span>
                        <span className="text-sm font-black uppercase">{formData.title}</span>
                    </div>
                    <div className="flex justify-between items-center py-4 border-b border-zinc-100">
                        <span className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                            {t('properties.new.steps.review.location')}
                        </span>
                        <span className="text-sm font-black uppercase">{formData.city}</span>
                    </div>
                    <div className="flex justify-between items-center py-4 border-b border-zinc-100">
                        <span className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                            {t('properties.new.steps.review.surface')}
                        </span>
                        <span className="text-sm font-black">{formData.size_sqm.toLocaleString(localeOf(language))} m²</span>
                    </div>
                    <div className="flex justify-between items-center py-4">
                        <span className="text-xs font-black text-zinc-400 uppercase tracking-widest">
                            {t('properties.new.steps.review.pricing')}
                        </span>
                        <span className="text-sm font-black uppercase">
                            {euros(formData.monthly_rent, language)}/{t('properties.new.steps.review.perMonth')}
                        </span>
                    </div>
                </div>
            </div>

            {(formData.public_transport.length > 0 || formData.nearby_landmarks.length > 0) && (
                <div className="glass-card !p-12 rounded-[4rem] border-zinc-100 grid grid-cols-1 sm:grid-cols-2 gap-8">
                    {formData.public_transport.length > 0 && (
                        <div className="space-y-3">
                            <label className="text-xs font-black uppercase tracking-[0.4em] text-zinc-400">
                                {t('property.transport', undefined, 'Public Transit')}
                            </label>
                            <ul className="space-y-2">
                                {formData.public_transport.map((item: any, i: number) => (
                                    <li key={i} className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                                        {item.line || item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                    {formData.nearby_landmarks.length > 0 && (
                        <div className="space-y-3">
                            <label className="text-xs font-black uppercase tracking-[0.4em] text-zinc-400">
                                {t('property.landmarks', undefined, 'Points of Interest')}
                            </label>
                            <ul className="space-y-2">
                                {formData.nearby_landmarks.map((item: any, i: number) => (
                                    <li key={i} className="text-xs font-black text-zinc-700 uppercase tracking-wider">
                                        {item.name || item}
                                    </li>
                                ))}
                            </ul>
                        </div>
                    )}
                </div>
            )}

            {/* Legal declaration */}
            <label
                htmlFor="declaration-checkbox"
                className={`flex items-start gap-4 p-6 rounded-3xl border-2 cursor-pointer transition-all ${
                    declared ? 'border-zinc-900 bg-zinc-50' : 'border-zinc-200 bg-white hover:border-zinc-400'
                }`}
            >
                <div className="relative mt-0.5 flex-shrink-0">
                    <input
                        id="declaration-checkbox"
                        type="checkbox"
                        checked={declared}
                        onChange={(e) => setDeclared(e.target.checked)}
                        className="sr-only"
                    />
                    <div className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                        declared ? 'bg-zinc-900 border-zinc-900' : 'border-zinc-300 bg-white'
                    }`}>
                        {declared && (
                            <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                            </svg>
                        )}
                    </div>
                </div>
                <span className="text-xs font-semibold text-zinc-600 leading-relaxed">
                    {t('properties.new.steps.review.declaration')}
                </span>
            </label>

            <div className="flex gap-6">
                <button
                    onClick={onBack}
                    disabled={loading}
                    className="px-12 py-6 bg-zinc-100 text-zinc-500 rounded-[2rem] text-xs font-black uppercase tracking-[0.4em] hover:bg-zinc-200 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                >
                    {t('properties.new.navigation.back')}
                </button>
                <button
                    onClick={onSubmit}
                    disabled={loading || !declared}
                    className="flex-1 py-8 bg-zinc-900 text-white text-sm font-black uppercase tracking-[0.5em] rounded-[2.5rem] shadow-2xl hover:scale-[1.02] active:scale-95 transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
                >
                    {loading
                        ? t('properties.new.steps.review.initializing')
                        : t('properties.new.steps.review.commitButton')}
                </button>
            </div>
        </div>
    );
}
