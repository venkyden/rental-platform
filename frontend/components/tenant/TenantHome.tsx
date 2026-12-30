'use client';

import { useCallback, useEffect, useState } from 'react';
import { useLanguage } from '@/lib/LanguageContext';
import { apiClient } from '@/lib/api';
import { leaseApi } from '@/app/lib/api/lease';
import { PageHeader } from '@/components/ui/PageHeader';
import { NextStep } from '@/components/ui/NextStep';
import { StopThread, type Stop } from '@/components/ui/StopThread';
import type { StepState } from '@/components/ui/StepBar';
import { ButtonLink, Button } from '@/components/ui/Button';
import { TallLink } from './TallLink';
import { VisitsNotice } from '@/components/visits/VisitsNotice';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { Stamp } from '@/components/ui/Stamp';
import { TickList, TickRow } from '@/components/ui/Tick';
import {
    bandKey,
    guaranteeFirst,
    guarantorState,
    isAccepted,
    isLeaseSigned,
    isSignable,
    isOpen,
    leaseFor,
    type TenantApplication,
    type TenantLease,
    type VerificationStatus,
} from './journey';

interface HomeUser {
    id: string;
    full_name?: string | null;
    first_name?: string | null;
    preferences?: { tenant?: { situation?: string } };
}

interface HomeData {
    status: VerificationStatus;
    applications: TenantApplication[];
    leases: TenantLease[];
    /** Saved rooms; null when the wishlist could not be read. */
    saved: number | null;
    unread: number | null;
    /** E-sign state of the lease waiting for the tenant, when there is one. */
    signStatus: { leaseId: string; you_signed: boolean } | null;
}

type Load = { state: 'loading' } | { state: 'error' } | { state: 'ready'; data: HomeData };

const SAVED_LIMIT = 200; // the wishlist endpoint's own page cap

/** Neutral placeholder blocks. Shows no tenant content, so it is also the role-guard screen. */
export function QuietSkeleton({ label }: { label: string }) {
    return (
        <div role="status" aria-busy="true" className="space-y-6">
            <span className="sr-only">{label}</span>
            <div className="h-5 w-40 animate-pulse rounded-full bg-zinc-200/70 motion-reduce:animate-none" />
            <div className="h-12 w-full max-w-md animate-pulse rounded-2xl bg-zinc-200/70 motion-reduce:animate-none" />
            <div className="h-40 w-full animate-pulse rounded-[2rem] bg-zinc-200/60 motion-reduce:animate-none" />
            <div className="h-56 w-full animate-pulse rounded-[2rem] bg-zinc-200/40 motion-reduce:animate-none" />
        </div>
    );
}

const byNewest = (a: TenantApplication, b: TenantApplication) =>
    new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime();

/** The newest accepted application whose lease still needs signing, with that lease. */
function leaseToSign(applications: TenantApplication[], leases: TenantLease[], userId: string) {
    return applications
        .filter((a) => isAccepted(a.status))
        .sort(byNewest)
        .map((app) => ({ app, lease: leaseFor(app, leases, userId) }))
        .find((x) => x.lease && isSignable(x.lease));
}

async function loadHome(userId: string): Promise<HomeData> {
    const [statusRes, appsRes, leasesRes, savedRes, unreadRes] = await Promise.allSettled([
        apiClient.client.get('/verification/status'),
        apiClient.client.get('/applications/me'),
        leaseApi.list(),
        apiClient.getSavedProperties({ limit: SAVED_LIMIT }),
        apiClient.client.get('/inbox/unread-count'),
    ]);
    // Without these two the next step and the thread would be guesses. Leases are
    // optional: if they fail to load, the sign stop reads "being prepared" instead.
    if (statusRes.status === 'rejected' || appsRes.status === 'rejected') {
        throw new Error('home data unavailable');
    }
    const applications: TenantApplication[] = appsRes.value.data ?? [];
    const leases: TenantLease[] = leasesRes.status === 'fulfilled' ? leasesRes.value ?? [] : [];

    let signStatus: HomeData['signStatus'] = null;
    const toSign = leaseToSign(applications, leases, userId)?.lease;
    if (toSign) {
        try {
            const res = await apiClient.client.get(`/esign/leases/${toSign.id}/status`);
            signStatus = { leaseId: toSign.id, you_signed: Boolean(res.data?.you_signed) };
        } catch {
            signStatus = null; // unknown: the screen still links to the lease
        }
    }

    return {
        status: statusRes.value.data,
        applications,
        leases,
        saved: savedRes.status === 'fulfilled' && Array.isArray(savedRes.value) ? savedRes.value.length : null,
        unread: unreadRes.status === 'fulfilled' ? Number(unreadRes.value.data?.total_unread) || 0 : null,
        signStatus,
    };
}

export default function TenantHome({ user }: { user: HomeUser }) {
    const { t } = useLanguage();
    const [load, setLoad] = useState<Load>({ state: 'loading' });

    const fetchHome = useCallback(async () => {
        setLoad({ state: 'loading' });
        try {
            setLoad({ state: 'ready', data: await loadHome(user.id) });
        } catch {
            setLoad({ state: 'error' });
        }
    }, [user.id]);

    useEffect(() => {
        fetchHome();
    }, [fetchHome]);

    const firstName = user.first_name?.trim() || user.full_name?.trim().split(/\s+/)[0] || '';

    return (
        <div className="space-y-10 pb-6">
            <PageHeader
                eyebrow={firstName ? t('tenantHome.greeting', { name: firstName }) : t('tenantHome.greetingPlain')}
                title={t('tenantHome.title')}
                accent={t('tenantHome.accent')}
            />

            {load.state === 'loading' && <QuietSkeleton label={t('tenantHome.loading')} />}

            {load.state === 'error' && (
                <Card role="alert" className="max-w-xl">
                    <h2 className="text-[1.4rem] text-zinc-950">{t('tenantHome.error.title')}</h2>
                    <p className="mt-2 text-[15px] text-zinc-600">{t('tenantHome.error.body')}</p>
                    <Button variant="secondary" className="mt-5" onClick={fetchHome}>
                        {t('tenantHome.error.retry')}
                    </Button>
                </Card>
            )}

            {load.state === 'ready' && <Journey data={load.data} userId={user.id} askGuaranteeFirst={guaranteeFirst(user)} />}
        </div>
    );
}

function Journey({ data, userId, askGuaranteeFirst }: { data: HomeData; userId: string; askGuaranteeFirst: boolean }) {
    const { t } = useLanguage();
    const { status, applications, leases, saved, unread, signStatus } = data;

    const identityDone = Boolean(status.identity_verified);
    const incomeDone = Boolean(status.solvency_verified);
    const guarantor = guarantorState(status);
    const incomeNeeded = !incomeDone && guarantor !== 'checked';
    const band = bandKey(status);

    const accepted = applications.filter((a) => isAccepted(a.status)).sort(byNewest);
    const active = applications.filter((a) => isOpen(a.status) || isAccepted(a.status));
    const sentCount = applications.filter((a) => a.status !== 'withdrawn').length;

    const signedLease = leases.find((l) => l.tenant_id === userId && isLeaseSigned(l.status));
    const toSign = leaseToSign(applications, leases, userId);
    // The sign status was fetched for one lease: only trust it for that lease.
    const youSigned = Boolean(signStatus && toSign?.lease && signStatus.leaseId === toSign.lease.id && signStatus.you_signed);
    const propertyName = (app?: TenantApplication) => app?.property?.title || t('tenantHome.applied.untitled');

    // ── The one next step ──
    // A lease waiting for the tenant's signature outranks the income check:
    // signing needs a checked identity, nothing more.
    let next: { key: string; href: string; params?: Record<string, string> };
    if (!identityDone) next = { key: 'identity', href: '/verification' };
    else if (toSign?.lease && !youSigned) next = { key: 'sign', href: `/leases/${toSign.lease.id}/sign`, params: { property: propertyName(toSign.app) } };
    else if (incomeNeeded && askGuaranteeFirst && (guarantor === 'optional' || guarantor === 'expired')) next = { key: 'guarantee', href: '/verification' };
    else if (incomeNeeded) next = { key: 'income', href: '/verification' };
    else if (active.length === 0) next = { key: 'find', href: '/search' };
    else next = { key: 'applications', href: '/applications' };

    // ── The four stops ──
    const findBody: string[] = [];
    if (saved && saved > 0) {
        const n = saved >= SAVED_LIMIT ? `${SAVED_LIMIT}+` : String(saved);
        findBody.push(saved === 1 ? t('tenantHome.stops.find.savedOne') : t('tenantHome.stops.find.savedMany', { count: n }));
    }
    findBody.push(
        sentCount === 0
            ? t('tenantHome.stops.find.none')
            : sentCount === 1
              ? t('tenantHome.stops.find.sentOne')
              : t('tenantHome.stops.find.sentMany', { count: sentCount }),
    );

    let signBody: string;
    if (signedLease) signBody = t('tenantHome.stops.sign.done');
    else if (toSign) signBody = youSigned ? t('tenantHome.stops.sign.youSigned') : t('tenantHome.stops.sign.ready');
    else if (accepted.length > 0) signBody = t('tenantHome.stops.sign.preparing', { property: propertyName(accepted[0]) });
    else signBody = t('tenantHome.stops.sign.later');
    const leaseLink = signedLease?.id ?? toSign?.lease?.id;

    const done = [active.length > 0, identityDone && !incomeNeeded, Boolean(signedLease), false];
    const firstOpen = done.indexOf(false);
    const stateOf = (i: number): StepState => (done[i] ? 'done' : i === firstOpen ? 'now' : 'later');

    const guarantorChip =
        guarantor === 'checked' ? (
            <Chip tone="done">{t('tenantHome.stops.checked.guarantor')}</Chip>
        ) : guarantor === 'sent' ? (
            <Chip tone="plain">{t('tenantHome.stops.checked.guarantorSent')}</Chip>
        ) : guarantor === 'none' ? (
            <Chip tone="plain">{t('tenantHome.stops.checked.guarantorNone')}</Chip>
        ) : (
            <Chip tone="todo">{t('tenantHome.stops.checked.guarantorOptional')}</Chip>
        );

    const stops: Stop[] = [
        {
            title: t('tenantHome.stops.find.title'),
            body: accepted.length > 0 ? t('tenantHome.stops.find.accepted', { property: propertyName(accepted[0]) }) : findBody.join(' · '),
            state: stateOf(0),
            extra:
                applications.length > 0 ? (
                    <TallLink href="/applications">{t('tenantHome.stops.find.applications')}</TallLink>
                ) : (
                    <TallLink href="/search">{t('tenantHome.stops.find.search')}</TallLink>
                ),
        },
        {
            title: t('tenantHome.stops.checked.title'),
            state: stateOf(1),
            extra: (
                <>
                    {identityDone ? <Chip tone="done">{t('tenantHome.stops.checked.identity')}</Chip> : <Chip tone="todo">{t('tenantHome.stops.checked.identityTodo')}</Chip>}
                    {incomeDone ? <Chip tone="done">{t('tenantHome.stops.checked.income')}</Chip> : incomeNeeded && <Chip tone="todo">{t('tenantHome.stops.checked.incomeTodo')}</Chip>}
                    {guarantorChip}
                    <span className="basis-full" aria-hidden="true" />
                    <TallLink href="/verification">{t('tenantHome.stops.checked.link')}</TallLink>
                </>
            ),
        },
        {
            title: t('tenantHome.stops.sign.title'),
            body: signBody,
            state: stateOf(2),
            extra: leaseLink ? <TallLink href={`/leases/${leaseLink}/sign`}>{t('tenantHome.stops.sign.link')}</TallLink> : undefined,
        },
        {
            title: t('tenantHome.stops.move.title'),
            body: t('tenantHome.stops.move.body'),
            state: stateOf(3),
            extra: signedLease ? <TallLink href={`/leases/${signedLease.id}/inventory`}>{t('inventory.link')}</TallLink> : undefined,
        },
    ];

    return (
        <div className="flex flex-wrap items-start gap-8">
            <div className="min-w-0 flex-[999_1_560px] space-y-10">
                <NextStep
                    label={t('tenantHome.next.label')}
                    title={t(`tenantHome.next.${next.key}.title`)}
                    body={t(`tenantHome.next.${next.key}.body`, next.params)}
                    action={
                        <ButtonLink href={next.href} arrow>
                            {t(`tenantHome.next.${next.key}.cta`)}
                        </ButtonLink>
                    }
                />

                <section aria-labelledby="home-stops">
                    <h2 id="home-stops" className="sr-only">{t('tenantHome.stops.label')}</h2>
                    <StopThread
                        stops={stops}
                        label={t('tenantHome.stops.label')}
                        stateLabels={{ done: t('ui.stop.done'), now: t('ui.stop.now'), later: t('ui.stop.later') }}
                    />
                </section>
            </div>

            <aside className="min-w-0 flex-[1_1_300px] space-y-5">
                <section aria-labelledby="home-sees" className="rounded-[1.75rem] border border-gold-line bg-gold-wash p-6">
                    <h2 id="home-sees" className="text-[1.3rem] text-zinc-950">{t('tenantHome.sees.title')}</h2>
                    <div className="mt-2">
                        <TickList>
                            <TickRow done={identityDone} detail={identityDone ? t('tenantHome.sees.identityDetail') : undefined}>
                                {identityDone ? t('tenantHome.sees.identity') : t('tenantHome.sees.identityTodo')}
                            </TickRow>
                            {(incomeDone || incomeNeeded) && <TickRow
                                done={incomeDone}
                                detail={incomeDone ? (band ? t(`tenantHome.bands.${band}`) : t('tenantHome.sees.incomeDetail')) : undefined}
                            >
                                {incomeDone ? t('tenantHome.sees.income') : t('tenantHome.sees.incomeTodo')}
                            </TickRow>}
                            {guarantor === 'checked' && <TickRow>{t(status?.guarantor_type === 'physical' ? 'verification.hub.guarantor.papers' : 'tenantHome.sees.guarantor')}</TickRow>}
                            {guarantor === 'sent' && <TickRow done={false}>{t('tenantHome.sees.guarantorSent')}</TickRow>}
                        </TickList>
                    </div>
                    <p className="mt-3 text-[13px] text-zinc-600">{t('tenantHome.sees.note')}</p>
                    {(identityDone || incomeDone) && (
                        <Stamp className="mt-5" line1={t('tenantHome.sees.stampLine1')} line2={t('tenantHome.sees.stampLine2')} />
                    )}
                </section>

                <VisitsNotice />

                {unread !== null && unread > 0 && (
                    <Card>
                        <p className="text-[15px] font-semibold text-zinc-950">
                            {unread === 1 ? t('tenantHome.messages.one') : t('tenantHome.messages.many', { count: unread })}
                        </p>
                        <TallLink href="/inbox" className="mt-3">{t('tenantHome.messages.link')}</TallLink>
                    </Card>
                )}
            </aside>
        </div>
    );
}
