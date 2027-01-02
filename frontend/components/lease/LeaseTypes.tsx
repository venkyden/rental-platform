import { useLanguage } from '@/lib/LanguageContext';
import { Card } from '@/components/ui/Card';

/** `mobilite` has no official model to fill in: the landlord brings their own PDF. */
const GROUPS: [string, string[]][] = [['furnished', ['meuble', 'etudiant', 'mobilite']], ['unfurnished', ['vide']]];

/** The first question: which lease. `suggested` is the one that fits what the listing says. */
export function LeaseTypes({ value, suggested, byRoom, onChoose }: {
    value: string; suggested?: string; byRoom: boolean; onChoose: (type: string) => void;
}) {
    const { t } = useLanguage();
    return (
        <Card>
            <h2 className="text-2xl text-zinc-950">{t('leaseForm.types.title')}</h2>
            {byRoom && <p className="mt-1.5">{t('leaseForm.types.byRoom')}</p>}
            {GROUPS.map(([group, types]) => (
                <fieldset key={group} className="mt-5">
                    <legend className="font-semibold text-zinc-950">{t(`leaseForm.types.${group}`)}</legend>
                    <div className="mt-2 grid gap-3 sm:grid-cols-2">
                        {types.map((type) => (
                            <label key={type} className="flex cursor-pointer items-start gap-3 rounded-2xl border border-zinc-300 bg-white p-4 has-[:checked]:border-gold has-[:checked]:ring-1 has-[:checked]:ring-gold has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-gold">
                                <input type="radio" name="lease-type" value={type} checked={value === type} onChange={() => onChoose(type)}
                                    className="mt-1 h-5 w-5 flex-none accent-gold-ink" />
                                <span>
                                    <span className="font-semibold text-zinc-950">{t(`leaseForm.types.${type}.name`)}</span>
                                    <span className="mt-0.5 block text-sm">{t(`leaseForm.types.${type}.when`)}</span>
                                    {type === suggested && <span className="mt-1 block text-sm font-semibold text-gold-text">{t('leaseForm.types.suggested')}</span>}
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>
            ))}
            {!byRoom && <p className="mt-5 text-sm">{t('leaseForm.types.several')}</p>}
        </Card>
    );
}
