'use client';

import React, { useEffect } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { apiClient } from '@/lib/api';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';

// Only counts the backend stores. No revenue, no trends, nothing estimated.
interface Overview {
    active_properties: number;
    total_properties: number;
    pending_applications: number;
    total_views: number;
    unread_messages: number;
}

interface ChartResponse {
    points: { date: string; applications: number }[];
}

const LANDLORD_ROLES = ['landlord', 'property_manager', 'admin'];
const fetcher = (url: string) => apiClient.client.get(url).then((res) => res.data);
const textLink = 'inline-flex min-h-11 items-center text-sm font-semibold text-gold-text underline decoration-gold underline-offset-4 hover:text-zinc-950';

function Count({ label, value, detail, action }: { label: string; value: string; detail?: string; action?: React.ReactNode }) {
    return (
        <Card className="!p-5">
            <p className="text-sm font-semibold text-zinc-700">{label}</p>
            <p className="font-display mt-1 text-[2.4rem] font-medium leading-none text-zinc-950">{value}</p>
            {detail && <p className="mt-2 text-sm">{detail}</p>}
            {action}
        </Card>
    );
}

function Numbers() {
    const { user, loading: authLoading } = useAuth();
    const { t, language } = useLanguage();
    const router = useRouter();
    const isLandlord = !!user && LANDLORD_ROLES.includes(user.role);

    useEffect(() => {
        if (!authLoading && user && !LANDLORD_ROLES.includes(user.role)) router.replace('/dashboard');
    }, [authLoading, user, router]);

    const overview = useSWR<Overview>(isLandlord ? '/stats/landlord/overview' : null, fetcher);
    const chart = useSWR<ChartResponse>(isLandlord ? '/stats/landlord/revenue-chart?period=30D' : null, fetcher);

    const header = <PageHeader title={t('analytics.title')} accent={t('analytics.accent')} subtitle={t('analytics.subtitle')} />;
    const locale = language === 'fr' ? 'fr-FR' : 'en-GB';
    const n = (v: number) => v.toLocaleString(locale);

    if (overview.error || chart.error) {
        return (
            <div className="space-y-8">
                {header}
                <Card role="alert">
                    <h2 className="text-2xl text-zinc-950">{t('analytics.errorTitle')}</h2>
                    <p className="mt-2">{t('analytics.errorBody')}</p>
                    <Button variant="secondary" className="mt-4" onClick={() => { overview.mutate(); chart.mutate(); }}>
                        {t('analytics.retry')}
                    </Button>
                </Card>
            </div>
        );
    }

    if (!isLandlord || !overview.data || !chart.data) {
        return (
            <div className="space-y-8" aria-busy="true">
                {header}
                <span className="sr-only" role="status">{t('analytics.loading')}</span>
                <div className="grid gap-4 sm:grid-cols-2" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => <div key={i} className="h-36 animate-pulse rounded-[1.75rem] bg-zinc-200" />)}
                </div>
            </div>
        );
    }

    const o = overview.data;
    const points = chart.data.points;
    const received = points.reduce((sum, p) => sum + p.applications, 0);
    const since = points[0] ? new Date(`${points[0].date}T00:00:00`).toLocaleDateString(locale, { day: 'numeric', month: 'long' }) : '';

    return (
        <div className="space-y-8">
            {header}
            <div className="grid gap-4 sm:grid-cols-2">
                <Count label={t('analytics.live')} value={n(o.active_properties)} detail={t('analytics.liveDetail', { total: n(o.total_properties) })} />
                <Count
                    label={t('analytics.waiting')}
                    value={n(o.pending_applications)}
                    action={o.pending_applications > 0 ? <Link href="/applications/received" className={`${textLink} mt-1`}>{t('analytics.waitingAction')}</Link> : undefined}
                />
                <Count label={t('analytics.recent')} value={n(received)} detail={since ? t('analytics.recentDetail', { date: since }) : undefined} />
                <Count label={t('analytics.opens')} value={n(o.total_views)} detail={t('analytics.opensDetail')} />
                <Count
                    label={t('analytics.unread')}
                    value={n(o.unread_messages)}
                    action={o.unread_messages > 0 ? <Link href="/inbox" className={`${textLink} mt-1`}>{t('analytics.unreadAction')}</Link> : undefined}
                />
            </div>
        </div>
    );
}

export default function AnalyticsPage() {
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <Numbers />
            </PremiumLayout>
        </ProtectedRoute>
    );
}
