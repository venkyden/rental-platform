'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { apiClient } from '@/lib/api';
import { leaseApi } from '@/app/lib/api/lease';
import { useAuth } from '@/lib/useAuth';
import { useToast } from '@/lib/ToastContext';
import { useLanguage } from '@/lib/LanguageContext';
import { visitClock, visitDay, type Visit } from '@/lib/visits';
import { PageHeader } from '@/components/ui/PageHeader';
import { NextStep } from '@/components/ui/NextStep';
import { StepBar, type Step } from '@/components/ui/StepBar';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Chip } from '@/components/ui/Chip';
import { TallLink } from '@/components/tenant/TallLink';
import { QuietSkeleton } from '@/components/tenant/TenantHome';
import {
    isAccepted,
    isLeaseSigned,
    isOpen,
    leaseFor,
    shortDate,
    type TenantApplication,
    type TenantLease,
} from '@/components/tenant/journey';

/** Closed applications: which wording says why. */
const CLOSED_COPY: Record<string, 'declined' | 'withdrawn' | 'unavailable' | undefined> = {
    rejected: 'declined',
    withdrawn: 'withdrawn',
    closed: 'unavailable',
};

type Load = 'loading' | 'error' | 'ready';

const newest = (a: TenantApplication, b: TenantApplication) =>
    new Date(b.updated_at || b.created_at).getTime() - new Date(a.updated_at || a.created_at).getTime();

export default function ApplicationsPage() {
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <Applications />
            </PremiumLayout>
        </ProtectedRoute>
    );
}

function Applications() {
    const { user } = useAuth();
    const { t, language } = useLanguage();
    const toast = useToast();
    const [load, setLoad] = useState<Load>('loading');
    const [applications, setApplications] = useState<TenantApplication[]>([]);
    const [leases, setLeases] = useState<TenantLease[]>([]);
    const [visits, setVisits] = useState<Visit[]>([]);
    /** lease id → whether this tenant has already signed it. */
    const [youSigned, setYouSigned] = useState<Record<string, boolean>>({});
    const [confirming, setConfirming] = useState<TenantApplication | null>(null);
    const [withdrawing, setWithdrawing] = useState(false);
    const userId = user?.id;

    useEffect(() => {
        document.title = `${t('applications.myApplications')} | Roomivo`;
    }, [t]);

    const fetchAll = useCallback(async (quiet = false) => {
        if (!userId) return;
        if (!quiet) setLoad('loading');
        try {
            // Leases and visits are optional here: without them the accepted card says the lease
            // is being prepared, and no card mentions a visit.
            const [appsRes, leaseList, visitList] = await Promise.all([
                apiClient.client.get('/applications/me'),
                leaseApi.list().catch((): TenantLease[] => []),
                apiClient.client.get<Visit[]>('/visits/mine').then((r) => r.data, (): Visit[] => []),
            ]);
            const apps: TenantApplication[] = appsRes.data ?? [];
            const pending = apps
                .filter((a) => isAccepted(a.status))
                .map((a) => leaseFor(a, leaseList, userId))
                .filter((l): l is TenantLease => Boolean(l) && !isLeaseSigned(l!.status));
            const signs = await Promise.allSettled(pending.map((l) => apiClient.client.get(`/esign/leases/${l.id}/status`)));
            const signedMap: Record<string, boolean> = {};
            signs.forEach((r, i) => {
                if (r.status === 'fulfilled') signedMap[pending[i].id] = Boolean(r.value.data?.you_signed);
            });
            setApplications(apps);
            setLeases(leaseList);
            setVisits(visitList);
            setYouSigned(signedMap);
            setLoad('ready');
        } catch {
            setLoad('error');
        }
    }, [userId]);

    useEffect(() => {
        fetchAll();
    }, [fetchAll]);

    const handleWithdraw = async () => {
        if (!confirming) return;
        setWithdrawing(true);
        try {
            await apiClient.client.delete(`/applications/${confirming.id}`);
            toast.success(t('tenantHome.applied.toast.withdrawn'));
            setConfirming(null);
            await fetchAll(true);
        } catch {
            toast.error(t('tenantHome.applied.toast.withdrawError'));
        } finally {
            setWithdrawing(false);
        }
    };

    const accepted = applications.filter((a) => isAccepted(a.status)).sort(newest);
    const known = (s: string) => isAccepted(s) || CLOSED_COPY[s] !== undefined;
    // Anything that is not accepted or closed is still waiting for an answer.
    const waiting = applications.filter((a) => isOpen(a.status) || !known(a.status)).sort(newest);
    const closed = applications.filter((a) => CLOSED_COPY[a.status]).sort(newest);
    const title = (a: TenantApplication) => a.property?.title || t('tenantHome.applied.untitled');
    const visitLine = (a: TenantApplication) => {
        const visit = visits.find((v) => v.property_id === a.property_id && !v.is_host);
        return visit && t(`tenantHome.applied.visit.${visit.confirmed ? 'confirmed' : 'asked'}`, {
            day: visitDay(visit.start_time, language), time: visitClock(visit.start_time, language),
        });
    };

    return (
        <div className="mx-auto max-w-3xl space-y-8 pb-6">
            <Link
                href="/dashboard"
                className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-zinc-700 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                {t('tenantHome.applied.back')}
            </Link>

            <PageHeader
                title={t('tenantHome.applied.title')}
                accent={t('tenantHome.applied.accent')}
                subtitle={
                    load === 'ready' && applications.length > 0
                        ? applications.length === 1
                            ? t('tenantHome.applied.sentOne')
                            : t('tenantHome.applied.sentMany', { count: applications.length })
                        : undefined
                }
                actions={
                    load === 'ready' && applications.length > 0 ? (
                        <ButtonLink href="/search" variant="secondary">
                            {t('tenantHome.applied.find')}
                        </ButtonLink>
                    ) : undefined
                }
            />

            {load === 'loading' && <QuietSkeleton label={t('tenantHome.applied.loading')} />}

            {load === 'error' && (
                <Card role="alert">
                    <h2 className="text-[1.4rem] text-zinc-950">{t('tenantHome.applied.error.title')}</h2>
                    <p className="mt-2 text-[15px] text-zinc-600">{t('tenantHome.applied.error.body')}</p>
                    <Button variant="secondary" className="mt-5" onClick={() => fetchAll()}>
                        {t('tenantHome.applied.error.retry')}
                    </Button>
                </Card>
            )}

            {load === 'ready' && applications.length === 0 && (
                <Card tone="dashed" className="bg-white/60">
                    <h2 className="text-[1.6rem] text-zinc-950">{t('tenantHome.applied.empty.title')}</h2>
                    <p className="mt-2 max-w-[34rem] text-[15px] text-zinc-600">{t('tenantHome.applied.empty.body')}</p>
                    <ButtonLink href="/search" arrow className="mt-5">
                        {t('tenantHome.applied.empty.cta')}
                    </ButtonLink>
                </Card>
            )}

            {load === 'ready' && applications.length > 0 && (
                <div className="space-y-4">
                    {accepted.map((app, i) => {
                        const lease = userId ? leaseFor(app, leases, userId) : undefined;
                        const signed = lease ? isLeaseSigned(lease.status) : false;
                        const hasDocument = signed || Boolean(lease?.document_present);
                        const body = !lease || !hasDocument
                            ? t('tenantHome.applied.accepted.preparing')
                            : signed
                              ? t('tenantHome.applied.accepted.signed')
                              : youSigned[lease.id]
                                ? t('tenantHome.applied.accepted.youSigned')
                                : t('tenantHome.applied.accepted.ready');
                        const visit = visitLine(app);
                        const actions = (
                            <>
                                {lease && hasDocument && (
                                    <ButtonLink href={`/leases/${lease.id}/sign`} arrow={i === 0} variant={i === 0 ? 'primary' : 'secondary'}>
                                        {t('tenantHome.applied.accepted.cta')}
                                    </ButtonLink>
                                )}
                                {visit && <ButtonLink href="/visits" variant={i === 0 ? 'onInk' : 'secondary'}>{t('tenantHome.applied.visit.link')}</ButtonLink>}
                                <ButtonLink href={`/properties/${app.property_id}`} variant={i === 0 ? 'onInk' : 'secondary'}>
                                    {t('tenantHome.applied.listing')}
                                </ButtonLink>
                            </>
                        );
                        // One dark panel per screen: the newest yes. Any other yes is a plain card.
                        return i === 0 ? (
                            <NextStep
                                key={app.id}
                                label={t('tenantHome.applied.accepted.label', { date: shortDate(app.updated_at || app.created_at, language) })}
                                title={
                                    <>
                                        {t('tenantHome.applied.accepted.title', { property: title(app) })}{' '}
                                        <span className="italic text-gold-bright">{t('tenantHome.applied.accepted.accent')}</span>
                                    </>
                                }
                                body={signed ? body : `${body} ${t('conversation.payNothing')}`}
                                action={actions}
                            >
                                {visit && <p className="mt-3 text-[15px] font-semibold text-white">{visit}</p>}
                            </NextStep>
                        ) : (
                            <article key={app.id} className="rounded-[1.5rem] border border-gold-line bg-gold-wash p-5 sm:p-6">
                                <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-text">{t('tenantHome.applied.accepted.also')}</p>
                                <h2 className="mt-1 text-[1.3rem] text-zinc-950">{title(app)}</h2>
                                <p className="mt-1 text-[15px] text-zinc-700">{signed ? body : `${body} ${t('conversation.payNothing')}`}</p>
                                {visit && <p className="mt-2 text-[15px] font-semibold text-zinc-950">{visit}</p>}
                                <div className="mt-4 flex flex-wrap gap-2">{actions}</div>
                            </article>
                        );
                    })}

                    {waiting.map((app) => (
                        <WaitingCard key={app.id} app={app} title={title(app)} visit={visitLine(app)} onWithdraw={() => setConfirming(app)} />
                    ))}

                    {closed.map((app) => (
                        <article key={app.id} className="rounded-[1.5rem] border border-zinc-200 bg-paper p-5 sm:p-6">
                            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                <h2 className="text-[1.3rem] text-zinc-700">{title(app)}</h2>
                                <span className="text-xs font-semibold text-zinc-600">
                                    {t(`tenantHome.applied.${CLOSED_COPY[app.status]}.label`)}
                                </span>
                            </div>
                            <p className="mt-2 text-[15px] leading-relaxed text-zinc-600">
                                {t(`tenantHome.applied.${CLOSED_COPY[app.status]}.body`)}
                            </p>
                            {app.status !== 'withdrawn' && <TallLink href="/search">{t('tenantHome.applied.declined.link')}</TallLink>}
                        </article>
                    ))}
                </div>
            )}

            {confirming && (
                <WithdrawDialog
                    property={title(confirming)}
                    working={withdrawing}
                    onCancel={() => !withdrawing && setConfirming(null)}
                    onConfirm={handleWithdraw}
                />
            )}
        </div>
    );
}

function WaitingCard({ app, title, visit, onWithdraw }: { app: TenantApplication; title: string; visit?: string; onWithdraw: () => void }) {
    const { t, language } = useLanguage();
    const reviewing = app.status === 'reviewing';
    // No screen marks an application as under review any more; the step shows
    // only for the ones marked before.
    const steps: Step[] = [
        { label: t('tenantHome.applied.steps.sent'), state: 'done' },
        ...(reviewing ? [{ label: t('tenantHome.applied.steps.review'), state: 'done' as const }] : []),
        { label: t('tenantHome.applied.steps.answer'), state: 'now' },
    ];
    const me = app.tenant;
    const incomeDone = Boolean(me?.solvency_verified ?? me?.income_verified);
    const incomeNeeded = !incomeDone && me?.guarantor_status !== 'verified';

    return (
        <article className="rounded-[1.5rem] border border-zinc-200 bg-white p-5 shadow-[0_14px_28px_-22px_rgba(60,42,10,0.45)] sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                <h2 className="text-[1.3rem] text-zinc-950">{title}</h2>
                <span className="text-xs font-semibold text-zinc-600">{t('tenantHome.applied.sent', { date: shortDate(app.created_at, language) })}</span>
            </div>
            {app.property?.city && <p className="mt-0.5 text-sm text-zinc-600">{app.property.city}</p>}

            <div className="mt-4">
                <StepBar steps={steps} label={t('tenantHome.applied.steps.label')} />
            </div>
            {visit && <p className="mt-4 text-[15px] font-semibold text-zinc-950">{visit}</p>}

            {me && (
                <div className="mt-4">
                    <p className="text-[13px] text-zinc-600">{t('tenantHome.applied.ownerSees')}</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {me.identity_verified ? <Chip tone="done">{t('tenantHome.applied.chips.identity')}</Chip> : <Chip tone="todo">{t('tenantHome.applied.chips.identityTodo')}</Chip>}
                        {incomeDone ? <Chip tone="done">{t('tenantHome.applied.chips.income')}</Chip> : incomeNeeded && <Chip tone="todo">{t('tenantHome.applied.chips.incomeTodo')}</Chip>}
                        {me.situation_checked && <Chip tone="done">{t(`applicants.checks.situation.${me.situation_checked}`)}</Chip>}
                        {me.guarantor_status === 'verified' && <Chip tone="done">{t('tenantHome.applied.chips.guarantor')}</Chip>}
                        {me.bio?.trim() && <Chip>{t('tenantHome.applied.chips.intro')}</Chip>}
                    </div>
                    {(!me.identity_verified || incomeNeeded) && <TallLink href="/verification">{t('tenantHome.applied.addChecks')}</TallLink>}
                </div>
            )}

            <div className="mt-3 flex flex-wrap items-center gap-2">
                {visit && <ButtonLink href="/visits" variant="secondary">{t('tenantHome.applied.visit.link')}</ButtonLink>}
                <ButtonLink href={`/properties/${app.property_id}`} variant="secondary">
                    {t('tenantHome.applied.listing')}
                </ButtonLink>
                <button
                    type="button"
                    onClick={onWithdraw}
                    aria-label={t('tenantHome.applied.withdrawLabel', { property: title })}
                    className="min-h-11 rounded-full px-3 text-sm font-semibold text-zinc-600 underline underline-offset-4 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                    {t('tenantHome.applied.withdraw')}
                </button>
            </div>
        </article>
    );
}

function WithdrawDialog({ property, working, onCancel, onConfirm }: { property: string; working: boolean; onCancel: () => void; onConfirm: () => void }) {
    const { t } = useLanguage();
    const cancelRef = useRef<HTMLButtonElement>(null);
    // The parent passes a new onCancel on every render; keep the latest in a ref
    // so focus moves into the dialog once, on open, and back to the opener once.
    const onCancelRef = useRef(onCancel);
    onCancelRef.current = onCancel;

    useEffect(() => {
        const opener = document.activeElement as HTMLElement | null;
        cancelRef.current?.focus();
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onCancelRef.current();
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            opener?.focus?.();
        };
    }, []);

    return (
        <div className="fixed inset-0 z-[100] flex items-end justify-center p-4 sm:items-center">
            <div className="absolute inset-0 bg-ink/50" aria-hidden="true" onClick={onCancel} />
            <div
                role="alertdialog"
                aria-modal="true"
                aria-labelledby="withdraw-title"
                aria-describedby="withdraw-body"
                className="relative w-full max-w-md rounded-[1.75rem] bg-paper p-6 shadow-2xl"
            >
                <h2 id="withdraw-title" className="text-[1.5rem] text-zinc-950">{t('tenantHome.applied.dialog.title')}</h2>
                <p className="mt-1 text-sm font-semibold text-zinc-700">{property}</p>
                <p id="withdraw-body" className="mt-2 text-[15px] text-zinc-600">{t('tenantHome.applied.dialog.body')}</p>
                <div className="mt-6 flex flex-wrap justify-end gap-2">
                    <button
                        ref={cancelRef}
                        type="button"
                        onClick={onCancel}
                        disabled={working}
                        className="inline-flex min-h-11 items-center justify-center rounded-full border border-zinc-300 bg-white px-6 text-sm font-bold text-zinc-800 hover:border-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold disabled:opacity-50"
                    >
                        {t('tenantHome.applied.dialog.cancel')}
                    </button>
                    <Button variant="dark" onClick={onConfirm} disabled={working}>
                        {working ? t('tenantHome.applied.dialog.working') : t('tenantHome.applied.dialog.confirm')}
                    </Button>
                </div>
            </div>
        </div>
    );
}
