'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { InventoryDone } from '@/components/inventory/InventoryDone';
import { InventoryForm } from '@/components/inventory/InventoryForm';
import { InventorySign } from '@/components/inventory/InventorySign';
import { QuietSkeleton } from '@/components/tenant/TenantHome';
import { TallLink } from '@/components/tenant/TallLink';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiClient } from '@/lib/api';
import { errorCode, type Inventory } from '@/lib/inventory';
import { useLanguage } from '@/lib/LanguageContext';

function Report() {
    const { t } = useLanguage();
    const { id } = useParams<{ id: string }>();
    const [report, setReport] = useState<Inventory | null>(null);
    const [failed, setFailed] = useState<'' | 'load' | 'inventory_not_found'>('');

    const load = useCallback(async () => {
        try {
            setReport((await apiClient.client.get<Inventory>(`/inventory/${id}`)).data);
            setFailed('');
        } catch (err) {
            setFailed(errorCode(err) === 'inventory_not_found' ? 'inventory_not_found' : 'load');
        }
    }, [id]);
    useEffect(() => { load(); }, [load]);

    if (failed) {
        return (
            <Card role="alert">
                <h1 className="text-[1.4rem] text-zinc-950">{t(`inventory.errors.${failed}`)}</h1>
                {failed === 'load' && <Button variant="secondary" className="mt-5" onClick={load}>{t('tenantHome.error.retry')}</Button>}
            </Card>
        );
    }
    if (!report) return <QuietSkeleton label={t('inventory.loading')} />;

    return (
        <div className="space-y-6">
            <PageHeader title={t(`inventory.${report.type}.name`)} subtitle={report.address} />
            {report.status === 'completed' ? (
                <InventoryDone report={report} onChange={setReport} />
            ) : report.ready ? (
                <InventorySign report={report} onChange={setReport} reload={load} />
            ) : (
                // A new version means someone else's changes: start the form again from them.
                <InventoryForm key={report.version} report={report} onReady={(ready) => { setReport(ready); window.scrollTo(0, 0); }} reload={load} />
            )}
            <TallLink href={`/leases/${report.lease_id}/inventory`}>{t('inventory.back')}</TallLink>
        </div>
    );
}

export default function InventoryPage() {
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6"><Report /></div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}
