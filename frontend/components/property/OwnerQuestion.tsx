'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { Choice, Hint, inputClass } from '@/app/properties/new/steps/fields';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';

const KINDS = ['personne_physique', 'sci_familiale', 'personne_morale', 'manager'] as const;

export interface HomeOwner {
    /** `manager` is never saved: it only explains where to go. */
    kind: (typeof KINDS)[number];
    company_name?: string | null;
    siren?: string | null;
}

const digits = (text?: string | null) => (text ?? '').replace(/\s/g, '');

/** What stops this answer, as a translation key. */
export function ownerProblem(owner?: HomeOwner): string | null {
    if (!owner) return 'homeOwner.missing';
    if (owner.kind === 'manager') return 'homeOwner.managerStop';
    if (owner.kind === 'personne_physique') return null;
    return /^\d{9}$/.test(digits(owner.siren)) && owner.company_name?.trim() ? null : 'homeOwner.missingCompany';
}

type Found = { name: string; active: boolean; you_run_it: boolean };

/** Who owns the home. Starts from what the landlord said of this home, or of their last one. */
export function OwnerQuestion({ homeId, value, onChange }: { homeId?: string | null; value?: HomeOwner; onChange: (owner: HomeOwner) => void }) {
    const { t } = useLanguage();
    const [looked, setLooked] = useState<'looking' | 'company_unknown' | 'company_register_unavailable' | Found | null>(null);
    const latest = useRef(value);
    const typedName = useRef(false);
    useEffect(() => { latest.current = value; }, [value]);

    const change = (owner: HomeOwner) => { latest.current = owner; onChange(owner); };

    useEffect(() => {
        if (latest.current) return;
        apiClient.client.get('/home-owners', { params: homeId ? { property_id: homeId } : {} })
            .then(({ data }) => { if (data.owner && !latest.current) change(data.owner); }, () => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once per home
    }, [homeId]);

    const setSiren = async (siren: string) => {
        const number = digits(siren);
        // Another number is another company: its name must not stay, unless the landlord typed it.
        const other = number !== digits(latest.current?.siren) && !typedName.current;
        change({ ...latest.current!, siren, ...(other && { company_name: '' }) });
        setLooked(/^\d{9}$/.test(number) ? 'looking' : null);
        if (!/^\d{9}$/.test(number)) return;
        const still = () => digits(latest.current?.siren) === number;
        try {
            const { data } = await apiClient.client.get<Found>(`/home-owners/company/${number}`);
            if (!still()) return;
            setLooked(data);
            typedName.current = false;
            change({ ...latest.current!, company_name: data.name });
        } catch (error: any) {
            if (still()) setLooked(error.response?.status === 404 ? 'company_unknown' : 'company_register_unavailable');
        }
    };

    const isCompany = value?.kind === 'sci_familiale' || value?.kind === 'personne_morale';
    const found = looked !== null && typeof looked === 'object' ? looked : null;
    return (
        <div className="space-y-4">
            <Choice label={t('homeOwner.question')} value={value?.kind}
                options={KINDS.map((kind) => ({ value: kind, label: t(`homeOwner.kinds.${kind}`) }))}
                onChange={(kind) => change({ ...latest.current, kind })}>
                <Hint>{t(value?.kind === 'sci_familiale' ? 'homeOwner.familyHint' : 'homeOwner.why')}</Hint>
            </Choice>
            {value?.kind === 'manager' && (
                <div role="status" className="space-y-2 rounded-2xl border border-gold bg-gold-wash p-4 text-[15px] text-zinc-800">
                    <p>{t('homeOwner.managerClients')} <Link href="/auth/register?role=property_manager" className="font-semibold text-gold-text underline underline-offset-4">{t('homeOwner.managerLink')}</Link></p>
                    <p>{t('homeOwner.managerFamily')}</p>
                </div>
            )}
            {isCompany && (
                <div className="grid gap-4 sm:grid-cols-[12rem_1fr]">
                    <label className="text-sm font-semibold text-zinc-950">
                        {t('homeOwner.siren')}
                        <input inputMode="numeric" maxLength={15} value={value.siren ?? ''} onChange={(e) => setSiren(e.target.value)} className={`${inputClass} mt-2`} />
                    </label>
                    <label className="text-sm font-semibold text-zinc-950">
                        {t('homeOwner.companyName')}
                        <input maxLength={200} value={value.company_name ?? ''} onChange={(e) => { typedName.current = true; change({ ...value, company_name: e.target.value }); }} className={`${inputClass} mt-2`} />
                    </label>
                    <div role="status" className="space-y-1 sm:col-span-2">
                        {!looked && <Hint>{t('homeOwner.sirenHint')}</Hint>}
                        {looked === 'looking' && <Hint>{t('homeOwner.looking')}</Hint>}
                        {(looked === 'company_unknown' || looked === 'company_register_unavailable') && <Hint>{t(`homeOwner.${looked}`)}</Hint>}
                        {found && !found.active && <Hint alert>{t('homeOwner.closed')}</Hint>}
                        {found && <Hint>{t(found.you_run_it ? 'homeOwner.youRunIt' : 'homeOwner.notListed')}</Hint>}
                    </div>
                </div>
            )}
        </div>
    );
}
