'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';

export interface EnergyFields {
    dpe_number?: string;
    dpe_rating: string;
    dpe_value?: number;
    ges_rating: string;
    ges_value?: number;
}

const PROBLEMS = ['energy_number_invalid', 'energy_not_found', 'energy_unavailable'];

/** Saves with the listing that its class comes from the public register. The class
 * typed in the form stays if the register can't be reached. */
export async function keepEnergyCertificate(propertyId: string, number?: string) {
    if (!number) return;
    const form = new FormData();
    form.append('dpe_number', number);
    await apiClient.client.post(`/verification/property/${propertyId}/dpe`, form).catch(() => undefined);
}

/** Fills the energy figures in from the certificate's number. */
export default function EnergyLookup({ onFound }: { onFound: (fields: EnergyFields, lease: Record<string, string | number>) => void }) {
    const { t } = useLanguage();
    const [number, setNumber] = useState('');
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    const [found, setFound] = useState<{ dpe_rating: string; address: string | null; expired: boolean } | null>(null);

    const look = async () => {
        setBusy(true);
        setProblem('');
        setFound(null);
        try {
            const { data } = await apiClient.client.get(`/location/energy-certificate/${encodeURIComponent(number.trim())}`);
            // Only what the register gives: a figure it lacks doesn't wipe one already typed.
            const { address, expired, number: dpe_number, lease, ...figures } = data;
            const known = Object.fromEntries(Object.entries(figures).filter(([, value]) => value !== null));
            onFound({ ...(known as unknown as EnergyFields), dpe_number }, lease ?? {});
            setFound({ dpe_rating: data.dpe_rating, address, expired });
        } catch (error: any) {
            const code = error?.response?.data?.detail;
            setProblem(PROBLEMS.includes(code)
                ? t(`energyLookup.${code}`)
                : apiErrorMessage(error, t, t('energyLookup.energy_unavailable')));
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="space-y-3">
            <label htmlFor="dpe-number" className="block text-sm font-semibold text-zinc-950">{t('energyLookup.label')}</label>
            <p id="dpe-number-help" className="text-sm text-zinc-600">{t('energyLookup.help')}</p>
            <div className="flex flex-col gap-3 sm:flex-row">
                <input
                    id="dpe-number"
                    value={number}
                    onChange={(e) => setNumber(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            if (number.trim() && !busy) look();
                        }
                    }}
                    aria-describedby="dpe-number-help"
                    autoComplete="off"
                    maxLength={30}
                    placeholder="2611E0031228S"
                    className="min-h-11 w-full !rounded-2xl border border-zinc-300 bg-white px-4 text-zinc-950"
                />
                <button
                    type="button"
                    onClick={look}
                    disabled={busy || !number.trim()}
                    className="min-h-11 flex-none rounded-full bg-gold-ink px-6 text-sm font-bold text-white disabled:opacity-50"
                >
                    {t(busy ? 'energyLookup.busy' : 'energyLookup.button')}
                </button>
            </div>
            {problem && <p role="alert" className="text-sm font-semibold text-red-700">{problem}</p>}
            {found && (
                <div role="status" className="rounded-2xl border border-gold-line bg-gold-wash p-4 text-sm text-zinc-800">
                    <p className="font-semibold">{t('energyLookup.found', { cls: found.dpe_rating })}</p>
                    {found.address && <p>{t('energyLookup.address', { address: found.address })}</p>}
                    {found.expired && <p className="mt-1 font-semibold">{t('energyLookup.expired')}</p>}
                </div>
            )}
        </div>
    );
}
