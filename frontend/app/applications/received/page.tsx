'use client';

import { useEffect, useId, useState } from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import { useAuth } from '@/lib/useAuth';
import { apiClient } from '@/lib/api';
import { useToast } from '@/lib/ToastContext';
import { useLanguage } from '@/lib/LanguageContext';
import { PageHeader } from '@/components/ui/PageHeader';
import { Card } from '@/components/ui/Card';
import { VisitCard } from '@/components/visits/VisitCard';
import { Chip } from '@/components/ui/Chip';
import { Button, ButtonLink } from '@/components/ui/Button';
import { TickList, TickRow } from '@/components/ui/Tick';
import { applicantChecks, isOpen, type ReceivedApplication, type Translate } from '@/components/landlord/applicants';

const LANDLORD_ROLES = ['landlord', 'property_manager', 'admin'];
const fetcher = (url: string) => apiClient.client.get(url).then((res) => res.data);
const textLink = 'inline-flex min-h-11 items-center text-sm font-semibold text-gold-text underline decoration-gold underline-offset-4 hover:text-zinc-950';

type Decision = 'open' | 'confirmDecline' | 'accepted' | 'declined';
type AskState = 'closed' | 'open' | 'sending' | 'sent' | 'exists';

function formatDate(iso: string, language: string) {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(language === 'fr' ? 'fr-FR' : 'en-GB', { day: 'numeric', month: 'long' });
}

function AskQuestion({ app, name, t }: { app: ReceivedApplication; name: string; t: Translate }) {
    const toast = useToast();
    const fieldId = useId();
    const [state, setState] = useState<AskState>('closed');
    const [text, setText] = useState('');
    const tenantId = app.tenant?.id;

    if (!tenantId) return null;

    if (state === 'closed') {
        return (
            <button type="button" onClick={() => setState('open')} className={`${textLink} self-center`}>
                {t('applicants.ask')}
            </button>
        );
    }
    if (state === 'sent' || state === 'exists') {
        return (
            <p className="text-center text-sm" role="status">
                {t(state === 'sent' ? 'applicants.sent' : 'applicants.alreadyTalking')}{' '}
                <Link href="/inbox" className={textLink}>{t('applicants.openMessages')}</Link>
            </p>
        );
    }

    const send = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!text.trim()) return;
        setState('sending');
        try {
            await apiClient.client.post('/conversations', {
                property_id: app.property_id,
                tenant_id: tenantId,
                initial_message: text.trim(),
            });
            setState('sent');
        } catch (err: any) {
            if (err?.response?.status === 400 && String(err.response.data?.detail || '').includes('already exists')) {
                setState('exists');
            } else {
                setState('open');
                toast.error(t('applicants.sendError'));
            }
        }
    };

    return (
        <form onSubmit={send} className="space-y-3">
            <label htmlFor={fieldId} className="block text-sm font-semibold text-zinc-950">{t('applicants.askLabel', { name })}</label>
            <textarea
                id={fieldId}
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={3}
                maxLength={2000}
                placeholder={t('applicants.askPlaceholder')}
                className="w-full rounded-2xl border border-zinc-300 bg-white px-4 py-3 text-[15px] text-zinc-950 focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/40"
            />
            <div className="flex flex-wrap gap-3">
                <Button type="submit" variant="dark" disabled={state === 'sending' || !text.trim()}>{t('applicants.send')}</Button>
                <Button variant="secondary" onClick={() => setState('closed')}>{t('applicants.cancel')}</Button>
            </div>
        </form>
    );
}

/** What the applicant wrote and what was checked. */
function ApplicantDetails({ app, headingId, t }: { app: ReceivedApplication; headingId: string; t: Translate }) {
    const { language } = useLanguage();
    const checks = applicantChecks(app.tenant, t, language);
    return (
        <>
            {app.cover_letter && (
                <figure className="mt-5">
                    <figcaption className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-text">{t('applicants.message')}</figcaption>
                    <blockquote className="mt-2 whitespace-pre-line break-words rounded-[1.25rem] border border-zinc-200 bg-paper px-4 py-3.5 text-[15px] leading-relaxed text-zinc-700">
                        {app.cover_letter}
                    </blockquote>
                </figure>
            )}
            {app.tenant?.bio && (
                <div className="mt-4">
                    <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-text">{t('applicants.about')}</p>
                    <p className="mt-1 whitespace-pre-line break-words text-[15px]">{app.tenant.bio}</p>
                </div>
            )}

            <section className="mt-6" aria-labelledby={`${headingId}-checks`}>
                <h3 id={`${headingId}-checks`} className="text-xl text-zinc-950">{t('applicants.checked')}</h3>
                {checks.length > 0 ? (
                    <div className="mt-2">
                        <TickList ruled>
                            {checks.map((c) => <TickRow key={c.key} detail={c.detail}>{c.label}</TickRow>)}
                        </TickList>
                    </div>
                ) : (
                    <p className="mt-2 text-sm">{t('applicants.noChecks')}</p>
                )}
                <p className="mt-2 text-sm">{t('applicants.subtitle')}</p>
            </section>
        </>
    );
}

function ApplicantCard({ app, t, language, onChange }: { app: ReceivedApplication; t: Translate; language: string; onChange: () => void }) {
    const toast = useToast();
    const [decision, setDecision] = useState<Decision>('open');
    const [busy, setBusy] = useState(false);
    const name = app.tenant?.full_name || t('applicants.anApplicant');
    const headingId = `application-${app.id}-name`;

    const answer = async (status: 'approved' | 'rejected') => {
        setBusy(true);
        try {
            await apiClient.client.patch(`/applications/${app.id}`, { status });
            setDecision(status === 'approved' ? 'accepted' : 'declined');
        } catch {
            toast.error(t('applicants.actionError'));
        } finally {
            setBusy(false);
        }
    };

    return (
        <Card id={`application-${app.id}`} aria-labelledby={headingId} className="scroll-mt-28 !p-5 sm:!p-7">
            <h2 id={headingId} className="break-words text-[1.9rem] text-zinc-950">{name}</h2>
            <p className="mt-1 text-[15px]">
                {t('applicants.appliedFor', { place: app.property?.title || t('applicants.aPlace'), date: formatDate(app.created_at, language) })}
            </p>

            {app.visit && <div className="mt-5"><VisitCard visit={app.visit} onChange={onChange} /></div>}
            <ApplicantDetails app={app} headingId={headingId} t={t} />

            <div className="mt-6" aria-live="polite">
                {decision === 'open' && (
                    <div className="flex flex-col gap-3">
                        <Button onClick={() => answer('approved')} disabled={busy} className="w-full sm:w-auto">{t('applicants.accept')}</Button>
                        <Button variant="secondary" onClick={() => setDecision('confirmDecline')} disabled={busy} className="w-full sm:w-auto">
                            {t('applicants.decline')}
                        </Button>
                        <AskQuestion app={app} name={name} t={t} />
                    </div>
                )}
                {decision === 'confirmDecline' && (
                    <div className="rounded-[1.5rem] border border-zinc-200 bg-paper p-5">
                        <p className="font-display text-xl text-zinc-950">{t('applicants.confirmDecline', { name })}</p>
                        <p className="mt-1 text-sm">{t('applicants.confirmDeclineBody')}</p>
                        <div className="mt-4 flex flex-wrap gap-3">
                            <Button variant="dark" onClick={() => answer('rejected')} disabled={busy}>{t('applicants.confirmDeclineYes')}</Button>
                            <Button variant="secondary" onClick={() => setDecision('open')} disabled={busy}>{t('applicants.keep')}</Button>
                        </div>
                    </div>
                )}
                {decision === 'accepted' && (
                    <div className="rounded-[1.5rem] bg-ink p-5 text-white sm:p-6">
                        <p className="font-display text-2xl text-white">
                            {t('applicants.saidYes')} <span className="italic text-gold-bright">{t('applicants.saidYesAccent')}</span>
                        </p>
                        <p className="mt-1.5 text-[15px] text-zinc-300">{t('applicants.saidYesBody', { name })}</p>
                        <ButtonLink href={`/applications/${app.id}/lease`} arrow className="mt-4">{t('applicants.buildLease')}</ButtonLink>
                    </div>
                )}
                {decision === 'declined' && (
                    <div className="text-center">
                        <p className="font-display text-2xl text-zinc-950">{t('applicants.noted')}</p>
                        <p className="mt-1 text-sm">{t('applicants.notedBody', { name })}</p>
                    </div>
                )}
            </div>
        </Card>
    );
}

function AnsweredRow({ app, t }: { app: ReceivedApplication; t: Translate }) {
    const statusKey = ['approved', 'lease_created', 'rejected', 'withdrawn', 'closed'].includes(app.status) ? app.status : 'rejected';
    return (
        <li className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-200 py-4 last:border-b-0">
            <div className="min-w-0">
                <p className="break-words font-semibold text-zinc-950">{app.tenant?.full_name || t('applicants.anApplicant')}</p>
                <p className="break-words text-sm">{app.property?.title || t('applicants.aPlace')}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
                <Chip tone={app.status === 'approved' || app.status === 'lease_created' ? 'done' : 'plain'}>{t(`applicants.status.${statusKey}`)}</Chip>
                {app.status === 'approved' && <ButtonLink href={`/applications/${app.id}/lease`} arrow>{t('applicants.buildLease')}</ButtonLink>}
                {app.status === 'lease_created' && <Link href="/leases" className={textLink}>{t('applicants.seeLeases')}</Link>}
            </div>
            {(app.status === 'approved' || app.status === 'lease_created') && (
                <details className="basis-full">
                    <summary className="inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-zinc-700 hover:text-zinc-950">
                        {t('applicants.readAgain')}
                    </summary>
                    <ApplicantDetails app={app} headingId={`answered-${app.id}`} t={t} />
                    <div className="mt-4 pb-2"><AskQuestion app={app} name={app.tenant?.full_name || t('applicants.anApplicant')} t={t} /></div>
                </details>
            )}
        </li>
    );
}

function Skeleton({ label }: { label: string }) {
    return (
        <div aria-busy="true" className="space-y-6">
            <span className="sr-only" role="status">{label}</span>
            {[0, 1].map((i) => <div key={i} className="h-72 animate-pulse rounded-[1.75rem] bg-zinc-200" aria-hidden="true" />)}
        </div>
    );
}

function Applicants() {
    const { user, loading: authLoading } = useAuth();
    const { t, language } = useLanguage();
    const router = useRouter();
    const isLandlord = !!user && LANDLORD_ROLES.includes(user.role);
    const verified = !!user?.identity_verified;

    useEffect(() => {
        if (!authLoading && user && !LANDLORD_ROLES.includes(user.role)) router.replace('/dashboard');
    }, [authLoading, user, router]);

    useEffect(() => {
        document.title = `${t('applicants.metaTitle')} | Roomivo`;
    }, [t]);

    const { data, error, mutate } = useSWR<ReceivedApplication[]>(isLandlord && verified ? '/applications/received' : null, fetcher);

    // Bring the applicant the home screen linked to into view once the cards exist.
    useEffect(() => {
        if (!data || !window.location.hash) return;
        document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ block: 'start' });
    }, [data]);

    if (!isLandlord) return <Skeleton label={t('applicants.loading')} />;

    const header = (
        <div>
            <Link href="/dashboard/landlord" className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-zinc-700 hover:text-zinc-950">
                <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                {t('applicants.back')}
            </Link>
            <PageHeader className="mt-2" title={t('applicants.title')} accent={t('applicants.accent')} subtitle={t('applicants.subtitle')} />
        </div>
    );

    if (!verified) {
        return (
            <div className="space-y-8">
                {header}
                <Card tone="wash">
                    <h2 className="text-2xl text-zinc-950">{t('applicants.verifyTitle')}</h2>
                    <p className="mt-2">{t('applicants.verifyBody')}</p>
                    <ButtonLink href="/verification" arrow className="mt-4">{t('applicants.verifyAction')}</ButtonLink>
                </Card>
            </div>
        );
    }

    if (error) {
        return (
            <div className="space-y-8">
                {header}
                <Card role="alert">
                    <h2 className="text-2xl text-zinc-950">{t('applicants.errorTitle')}</h2>
                    <p className="mt-2">{t('applicants.errorBody')}</p>
                    <Button variant="secondary" className="mt-4" onClick={() => mutate()}>{t('applicants.retry')}</Button>
                </Card>
            </div>
        );
    }

    if (!data) {
        return (
            <div className="space-y-8">
                {header}
                <Skeleton label={t('applicants.loading')} />
            </div>
        );
    }

    const open = data.filter(isOpen);
    const answered = data.filter((a) => !isOpen(a));

    return (
        <div className="space-y-10">
            {header}
            {data.length === 0 && (
                <Card tone="dashed">
                    <h2 className="text-2xl text-zinc-950">{t('applicants.emptyTitle')}</h2>
                    <p className="mt-2">{t('applicants.emptyBody')}</p>
                    <ButtonLink href="/dashboard/landlord" variant="secondary" className="mt-4">{t('applicants.back')}</ButtonLink>
                </Card>
            )}
            {open.length > 0 && (
                <section aria-labelledby="applicants-waiting" className="space-y-5">
                    <p id="applicants-waiting" className="text-[11px] font-bold uppercase tracking-[0.22em] text-gold-text">
                        {t('applicants.waiting')} · {open.length}
                    </p>
                    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
                        {open.map((a) => <ApplicantCard key={a.id} app={a} t={t} language={language} onChange={() => mutate()} />)}
                    </div>
                </section>
            )}
            {answered.length > 0 && (
                <section aria-labelledby="applicants-answered">
                    <h2 id="applicants-answered" className="text-2xl text-zinc-950">{t('applicants.answered')}</h2>
                    <Card className="mt-3 !py-1">
                        <ul>{answered.map((a) => <AnsweredRow key={a.id} app={a} t={t} />)}</ul>
                    </Card>
                </section>
            )}
        </div>
    );
}

export default function ReceivedApplicationsPage() {
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <Applicants />
            </PremiumLayout>
        </ProtectedRoute>
    );
}
