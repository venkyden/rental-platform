'use client';

import { useCallback, useEffect, useState } from 'react';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { QuietSkeleton } from '@/components/tenant/TenantHome';
import { VisitCard } from '@/components/visits/VisitCard';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import type { Visit } from '@/lib/visits';

function Visits() {
    const { t } = useLanguage();
    const { user } = useAuth();
    const [visits, setVisits] = useState<Visit[] | null>(null);
    const [failed, setFailed] = useState(false);
    const side = user?.role === 'tenant' ? 'visitor' : 'host';

    const load = useCallback(async () => {
        try {
            const { data } = await apiClient.client.get<Visit[]>('/visits/mine');
            setVisits(data.filter((v) => v.is_booked));
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, []);
    useEffect(() => { load(); }, [load]);

    return (
        <div className="mx-auto max-w-3xl space-y-8 pb-6">
            <PageHeader title={t('visits.title')} accent={t('visits.accent')} />
            {failed ? (
                <Card role="alert">
                    <h2 className="text-[1.4rem] text-zinc-950">{t('visits.errors.load')}</h2>
                    <Button variant="secondary" className="mt-5" onClick={load}>{t('tenantHome.error.retry')}</Button>
                </Card>
            ) : visits === null ? (
                <QuietSkeleton label={t('visits.loading')} />
            ) : visits.length === 0 ? (
                <Card tone="dashed" className="bg-white/60">
                    <h2 className="text-[1.6rem] text-zinc-950">{t('visits.empty.title')}</h2>
                    <p className="mt-2 max-w-[34rem] text-[15px] text-zinc-600">{t(`visits.empty.${side}`)}</p>
                    <ButtonLink href={side === 'visitor' ? '/search' : '/properties'} arrow className="mt-5">{t(`visits.empty.${side}Cta`)}</ButtonLink>
                </Card>
            ) : (
                visits.map((visit) => <VisitCard key={visit.id} visit={visit} onChange={load} />)
            )}
        </div>
    );
}

export default function VisitsPage() {
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="px-6 py-10"><Visits /></div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}
