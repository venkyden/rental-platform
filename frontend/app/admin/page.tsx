'use client';

import Link from 'next/link';
import useSWR from 'swr';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { read } from '@/components/admin/AdminGate';
import Finder from '@/components/admin/Finder';
import ReasonForm from '@/components/admin/ReasonForm';
import TakeDown from '@/components/admin/TakeDown';
import { Button, TextLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { PageHeader } from '@/components/ui/PageHeader';
import { apiClient } from '@/lib/api';
import { localeOf, longDate } from '@/lib/format';
import { useLanguage } from '@/lib/LanguageContext';

type Overview = {
    accounts: Record<string, number>; suspended: number; listings: Record<string, number>;
    reports_waiting: number; lease_reviews_waiting: number; agencies_waiting: number; incidents_open: number;
};
type Account = {
    id: string; name: string | null; email: string; role: string; active: boolean; admin: boolean;
    email_confirmed: boolean; identity_checked: boolean; joined: string;
};
type Listing = { id: string; title: string; city: string; status: string; owner_email: string };
type Stuck = { id: string; user_name: string; type: string; minutes_stalled: number };
type Entry = { id: string; admin: string | null; action: string; target_id: string | null; reason: string | null; created_at: string };

export default function AdminPage() {
    const { t, language } = useLanguage();
    const { data, error, mutate: reloadOverview } = useSWR<Overview>('/admin/overview', read);
    const { data: checks, mutate: reloadChecks } = useSWR<Stuck[]>(data ? '/admin/verifications/pending' : null, read);
    const { data: log, mutate: reloadLog } = useSWR<Entry[]>(data ? '/admin/log' : null, read);

    const act = async (url: string, reason: string | undefined, reload: () => void) => {
        await apiClient.client.post(url, reason === undefined ? undefined : { reason });
        refresh(reload);
    };
    const refresh = (reload: () => void) => {
        reload();
        void reloadOverview();
        void reloadLog();
    };
    const total = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);
    const stuck = checks?.filter((check) => check.type === 'identity_stalled') ?? [];

    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <div className="mx-auto max-w-4xl space-y-12">
                    <PageHeader title={t('admin.title')} subtitle={t('admin.intro')} />
                    {error && <p role="alert" className="font-semibold">{t(error.response?.status === 403 ? 'reportsAdmin.forbidden' : 'admin.failed')}</p>}
                    {data && (
                        <>
                            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                <Figure label={t('reportsAdmin.title')} value={data.reports_waiting} href="/admin/reports" link={t('admin.open')} />
                                <Figure label={t('admin.agencies')} value={data.agencies_waiting} href="/admin/agencies" link={t('admin.open')} />
                                <Figure label={t('admin.leaseReviews.title')} value={data.lease_reviews_waiting} href="/admin/lease-reviews" link={t('admin.open')} />
                                <Figure label={t('admin.incidents')} value={data.incidents_open} href="/admin/disputes" link={t('admin.open')} />
                                <Figure label={t('admin.accounts.count')} value={total(data.accounts)}
                                    detail={t('admin.accounts.detail', { tenants: data.accounts.tenant ?? 0, landlords: data.accounts.landlord ?? 0, suspended: data.suspended })} />
                                <Figure label={t('admin.listings.count')} value={data.listings.active ?? 0}
                                    detail={t('admin.listings.detail', { total: total(data.listings) })} />
                            </section>

                            <Finder<Account> title={t('admin.accounts.title')} label={t('admin.accounts.label')} path="/admin/accounts">
                                {(person, reload) => (
                                    <>
                                        <p className="break-words font-semibold text-zinc-950">{person.name} · {person.email}</p>
                                        <p className="mt-1 text-[15px]">
                                            {[t(`admin.roles.${person.role}`), t('admin.accounts.joined', { date: longDate(person.joined, language) }),
                                                t(person.email_confirmed ? 'admin.accounts.emailConfirmed' : 'admin.accounts.emailNotConfirmed'),
                                                t(person.identity_checked ? 'admin.accounts.idChecked' : 'admin.accounts.idNotChecked')].join(' · ')}
                                        </p>
                                        {!person.active && <p className="mt-2 font-semibold text-rose-700">{t('admin.accounts.suspended')}</p>}
                                        {!person.admin && (
                                            <ReasonForm key={String(person.active)} label={t(person.active ? 'admin.accounts.suspend' : 'admin.accounts.restore')}
                                                hint={t(person.active ? 'admin.reasonSent' : 'admin.reasonKept')}
                                                onSubmit={(reason) => act(`/admin/accounts/${person.id}/${person.active ? 'suspend' : 'restore'}`, reason, reload)} />
                                        )}
                                    </>
                                )}
                            </Finder>

                            <Finder<Listing> title={t('admin.listings.title')} label={t('admin.listings.label')} path="/admin/listings">
                                {(listing, reload) => (
                                    <>
                                        <Link href={`/properties/${listing.id}`} className="font-semibold text-zinc-950 underline">{listing.title}</Link>
                                        <p className="mt-1 break-words text-[15px]">{[listing.city, t(`properties.filters.${listing.status}`), listing.owner_email].join(' · ')}</p>
                                        <TakeDown listingId={listing.id} onDone={() => refresh(reload)} />
                                    </>
                                )}
                            </Finder>

                            <section className="space-y-4">
                                <h2 className="text-2xl text-zinc-950">{t('admin.checks.title')}</h2>
                                {checks && stuck.length === 0 && <p>{t('admin.checks.none')}</p>}
                                {stuck.map((check) => (
                                    <Card key={check.id} className="flex flex-wrap items-center justify-between gap-4">
                                        <p>{t('admin.checks.waiting', { name: check.user_name, minutes: check.minutes_stalled })}</p>
                                        <Button variant="secondary" onClick={() => act(`/admin/verifications/${check.id}/reset?type=identity`, undefined, () => void reloadChecks()).catch(() => void reloadChecks())}>
                                            {t('admin.checks.reset')}
                                        </Button>
                                    </Card>
                                ))}
                            </section>

                            <section className="space-y-4">
                                <h2 className="text-2xl text-zinc-950">{t('admin.log.title')}</h2>
                                {log?.length === 0 && <p>{t('admin.log.empty')}</p>}
                                <ul className="divide-y divide-zinc-200">
                                    {log?.map((entry) => (
                                        <li key={entry.id} className="py-3 text-[15px]">
                                            <p className="font-semibold text-zinc-950">{t(`admin.log.actions.${entry.action}`)}</p>
                                            <p className="break-words text-zinc-600">{[new Date(entry.created_at).toLocaleString(localeOf(language), { dateStyle: 'long', timeStyle: 'short' }), entry.admin, entry.target_id].filter(Boolean).join(' · ')}</p>
                                            {entry.reason && <p className="mt-1 break-words">{entry.reason}</p>}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        </>
                    )}
                </div>
            </PremiumLayout>
        </ProtectedRoute>
    );
}

function Figure({ label, value, detail, href, link }: { label: string; value: number; detail?: string; href?: string; link?: string }) {
    return (
        <Card>
            <p className="text-sm text-zinc-600">{label}</p>
            <p className="font-display text-4xl text-zinc-950">{value}</p>
            {detail && <p className="mt-1 text-sm text-zinc-600">{detail}</p>}
            {href && <TextLink href={href} className="mt-3">{link}</TextLink>}
        </Card>
    );
}
