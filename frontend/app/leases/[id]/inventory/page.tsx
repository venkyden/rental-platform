'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { QuietSkeleton } from '@/components/tenant/TenantHome';
import { TallLink } from '@/components/tenant/TallLink';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiClient } from '@/lib/api';
import { errorCode, inventoryError, type InventorySummary } from '@/lib/inventory';
import { useLanguage } from '@/lib/LanguageContext';

interface LeaseReports {
    address: string;
    lease_signed: boolean;
    inventories: InventorySummary[];
}

function LeaseInventories() {
    const { t } = useLanguage();
    const router = useRouter();
    const { id } = useParams<{ id: string }>();
    const [reports, setReports] = useState<LeaseReports | null>(null);
    const [failed, setFailed] = useState(false);
    const [starting, setStarting] = useState('');
    const [error, setError] = useState('');
    const [moveInOpen, setMoveInOpen] = useState(false);

    const load = useCallback(async () => {
        try {
            setReports((await apiClient.client.get<LeaseReports>(`/inventory/lease/${id}`)).data);
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, [id]);
    useEffect(() => { load(); }, [load]);

    const start = async (type: string, withoutMoveIn = false) => {
        setStarting(type);
        setError('');
        try {
            const { data } = await apiClient.client.post<{ id: string }>('/inventory/', { lease_id: id, type, without_move_in: withoutMoveIn });
            router.push(`/inventory/${data.id}`);
        } catch (err) {
            if (errorCode(err) === 'inventory_move_in_open') setMoveInOpen(true);
            else setError(inventoryError(err, t));
            setStarting('');
        }
    };

    if (failed) {
        return (
            <Card role="alert">
                <h1 className="text-[1.4rem] text-zinc-950">{t('inventory.errors.load')}</h1>
                <Button variant="secondary" className="mt-5" onClick={load}>{t('tenantHome.error.retry')}</Button>
            </Card>
        );
    }
    if (!reports) return <QuietSkeleton label={t('inventory.loading')} />;

    return (
        <div className="space-y-6">
            <PageHeader title={t('inventory.title')} accent={t('inventory.accent')} subtitle={reports.address} />
            {!reports.lease_signed && <Card tone="wash"><p className="text-[15px] text-zinc-700">{t('inventory.errors.inventory_lease_not_signed')}</p></Card>}
            {(['move_in', 'move_out'] as const).map((type) => {
                const report = reports.inventories.find((r) => r.type === type);
                const step = !report ? null : report.status === 'completed' ? 'done' : report.ready ? 'toSign' : 'draft';
                return (
                    <Card key={type}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-[1.4rem] text-zinc-950">{t(`inventory.${type}.name`)}</h2>
                            {step && <Chip tone={step === 'done' ? 'done' : 'todo'}>{t(`inventory.step.${step}`)}</Chip>}
                        </div>
                        <p className="mt-2 max-w-[36rem] text-[15px] text-zinc-600">{t(`inventory.${type}.why`)}</p>
                        {report ? (
                            <ButtonLink href={`/inventory/${report.id}`} arrow className="mt-5">{t(`inventory.open.${step}`)}</ButtonLink>
                        ) : type === 'move_out' && moveInOpen ? (
                            <div role="alert" className="mt-5 border-t border-zinc-200 pt-5">
                                <h3 className="text-lg font-bold text-zinc-950">{t('inventory.moveInOpen.title')}</h3>
                                <p className="mt-1 max-w-[36rem] text-[15px] text-zinc-600">{t('inventory.moveInOpen.why')}</p>
                                <div className="mt-4 flex flex-wrap gap-3">
                                    <ButtonLink href={`/inventory/${reports.inventories.find((r) => r.type === 'move_in')?.id}`}>{t('inventory.moveInOpen.go')}</ButtonLink>
                                    <Button variant="secondary" disabled={Boolean(starting)} onClick={() => start(type, true)}>{t('inventory.moveInOpen.without')}</Button>
                                </div>
                            </div>
                        ) : (
                            <Button
                                variant={type === 'move_in' ? 'primary' : 'secondary'} className="mt-5"
                                disabled={!reports.lease_signed || Boolean(starting)} onClick={() => start(type)}
                            >
                                {t(starting === type ? 'inventory.starting' : `inventory.${type}.start`)}
                            </Button>
                        )}
                    </Card>
                );
            })}
            {error && <p role="alert" className="text-sm font-semibold text-red-700">{error}</p>}
            <TallLink href={`/leases/${id}/sign`}>{t('inventory.backToLease')}</TallLink>
        </div>
    );
}

export default function LeaseInventoriesPage() {
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="mx-auto max-w-3xl px-6 py-10"><LeaseInventories /></div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}
