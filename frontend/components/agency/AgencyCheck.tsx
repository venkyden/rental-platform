'use client';

import { useState } from 'react';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { useLanguage } from '@/lib/LanguageContext';
import { longDate } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

export interface Agency {
    siren: string; name: string; card_number: string; card_issuer: string; card_expires_on: string; guarantor: string;
    status: 'pending' | 'approved' | 'refused'; decision_reason: string | null;
}

const FIELDS = ['siren', 'card_number', 'card_issuer', 'card_expires_on', 'guarantor'] as const;
type Details = Record<(typeof FIELDS)[number], string>;

/** The agency's company and professional card, which a person at Roomivo compares with the public registers. */
export function AgencyCheck({ agency, onSent }: { agency: Agency | null; onSent: () => void }) {
    const { t, language } = useLanguage();
    const [editing, setEditing] = useState(!agency || agency.status === 'refused');
    const [details, setDetails] = useState<Details>(
        () => Object.fromEntries(FIELDS.map((f) => [f, agency?.[f] ?? ''])) as Details);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState('');

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        setSending(true);
        setError('');
        try {
            await apiClient.client.put('/agencies/mine', details);
            setEditing(false);
            onSent();
        } catch (err: any) {
            const code = err.response?.data?.detail;
            setError(/^agency_/.test(code) ? t(`agency.errors.${code}`) : apiErrorMessage(err, t, t('agency.errors.failed')));
        } finally {
            setSending(false);
        }
    };

    return (
        <div className="mt-4 max-w-[36rem] space-y-6">
            <p className="text-[15px] text-zinc-600">{t('agency.check.intro')}</p>
            {agency && (
                <Card tone={agency.status === 'approved' ? 'wash' : 'white'} role="status">
                    <p className="font-semibold text-zinc-950">{agency.name}</p>
                    <p className="mt-1 text-[15px] text-zinc-700">{t(`agency.check.${agency.status}`, { date: longDate(agency.card_expires_on, language) })}</p>
                    {agency.decision_reason && <p className="mt-2 whitespace-pre-wrap text-[15px] text-zinc-700">{agency.decision_reason}</p>}
                    {!editing && <Button variant="secondary" className="mt-4" onClick={() => setEditing(true)}>{t('agency.check.change')}</Button>}
                </Card>
            )}
            {editing && (
                <form onSubmit={send} className="space-y-5">
                    {FIELDS.map((f) => (
                        <div key={f} className="space-y-1.5">
                            <label htmlFor={f} className="text-sm font-semibold text-zinc-800">{t(`agency.check.fields.${f}`)}</label>
                            <input
                                id={f} required type={f === 'card_expires_on' ? 'date' : 'text'} inputMode={f === 'siren' ? 'numeric' : undefined}
                                maxLength={f === 'guarantor' ? 300 : 120} value={details[f]} aria-describedby={f === 'guarantor' ? 'guarantor-hint' : undefined}
                                onChange={(e) => setDetails((d) => ({ ...d, [f]: e.target.value }))}
                                className="min-h-11 w-full !rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-[15px]"
                            />
                            {f === 'guarantor' && <p id="guarantor-hint" className="text-[13px] text-zinc-600">{t('agency.check.guarantorHint')}</p>}
                        </div>
                    ))}
                    {error && <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">{error}</p>}
                    <Button type="submit" disabled={sending} arrow>{t(sending ? 'agency.check.sending' : 'agency.check.send')}</Button>
                </form>
            )}
        </div>
    );
}
