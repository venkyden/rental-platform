'use client';

import { useState } from 'react';
import useSWR from 'swr';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { PageHeader } from '@/components/ui/PageHeader';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import type { Agency } from '@/components/agency/AgencyCheck';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { longDate } from '@/lib/format';
import { useLanguage } from '@/lib/LanguageContext';

type Listed = Agency & { id: string; submitted_at: string; run_by_user: boolean; contact_name: string | null; contact_email: string; contact_identity_checked: boolean };

/** A person compares each agency's professional card with the public register, then decides. */
export default function AdminAgenciesPage() {
    const { t } = useLanguage();
    const { data, error, mutate } = useSWR<Listed[]>('/agencies/admin', (u: string) => apiClient.client.get(u).then((r) => r.data));
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="mx-auto max-w-3xl space-y-6">
                    <PageHeader title={t('agency.admin.title')} subtitle={t('agency.admin.intro')} />
                    {error && <p role="alert" className="font-semibold">{t(error.response?.status === 403 ? 'reportsAdmin.forbidden' : 'agency.admin.loadError')}</p>}
                    {data?.length === 0 && <p>{t('agency.admin.empty')}</p>}
                    {data?.map((agency) => <Decision key={agency.id} agency={agency} onDecided={() => mutate()} />)}
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}

function Decision({ agency, onDecided }: { agency: Listed; onDecided: () => void }) {
    const { t, language } = useLanguage();
    const [reason, setReason] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const decide = async (decision: 'approved' | 'refused') => {
        setBusy(true);
        setError('');
        try {
            await apiClient.client.post(`/agencies/admin/${agency.id}/decision`, { decision, reason: reason || null, submitted_at: agency.submitted_at });
            setReason('');
            onDecided();
        } catch (err: any) {
            const code = err.response?.data?.detail;
            setError(/^agency_/.test(code) ? t(`agency.errors.${code}`) : apiErrorMessage(err, t, t('agency.errors.failed')));
        } finally {
            setBusy(false);
        }
    };

    const facts: [string, string][] = [
        ['siren', agency.siren], ['card_number', agency.card_number], ['card_issuer', agency.card_issuer],
        ['card_expires_on', longDate(agency.card_expires_on, language)], ['guarantor', agency.guarantor],
    ];
    return (
        <Card>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-2xl text-zinc-950">{agency.name}</h2>
                <span className="text-sm font-semibold">{t(`agency.admin.status.${agency.status}`)}</span>
            </div>
            <p className="mt-1 break-words text-[15px]">{agency.contact_name} · {agency.contact_email}</p>
            <ul className="mt-2 list-disc pl-5 text-[15px]">
                <li>{t(agency.contact_identity_checked ? 'agency.admin.identityChecked' : 'agency.admin.identityMissing')}</li>
                <li>{t(agency.run_by_user ? 'agency.admin.director' : 'agency.admin.notDirector')}</li>
            </ul>
            <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                {facts.map(([name, value]) => (
                    <div key={name}><dt className="text-sm text-zinc-600">{t(`agency.check.fields.${name}`)}</dt><dd className="break-words font-semibold text-zinc-950">{value}</dd></div>
                ))}
            </dl>
            {agency.decision_reason && <p className="mt-4 border-l-2 border-zinc-200 pl-3 text-[15px]">{agency.decision_reason}</p>}
            {agency.status !== 'refused' && (
                <>
                    <label htmlFor={`reason-${agency.id}`} className="mt-5 block text-sm font-semibold">{t('agency.admin.reason')}</label>
                    <textarea id={`reason-${agency.id}`} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} className="mt-1.5 w-full !rounded-2xl border border-zinc-300 px-4 py-3" />
                </>
            )}
            {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
            <div className="mt-4 flex flex-wrap gap-3">
                {agency.status !== 'approved' && <Button disabled={busy} onClick={() => decide('approved')}>{t('agency.admin.approve')}</Button>}
                {agency.status !== 'refused' && (
                    <Button variant="secondary" disabled={busy || reason.trim().length < 20} onClick={() => decide('refused')}>
                        {t(agency.status === 'approved' ? 'agency.admin.withdraw' : 'agency.admin.refuse')}
                    </Button>
                )}
            </div>
        </Card>
    );
}
