'use client';

import React from 'react';
import useSWR from 'swr';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { apiClient } from '@/lib/api';
import { PageHeader } from '@/components/ui/PageHeader';
import { NextStep } from '@/components/ui/NextStep';
import { StopThread, type Stop } from '@/components/ui/StopThread';
import type { StepState } from '@/components/ui/StepBar';
import { Card } from '@/components/ui/Card';
import { VisitsNotice } from '@/components/visits/VisitsNotice';
import { Chip } from '@/components/ui/Chip';
import { Button, ButtonLink, buttonClasses } from '@/components/ui/Button';
import { TickList, TickMark, TickRow } from '@/components/ui/Tick';
import { applicantChecks, isOpen, type ReceivedApplication, type Translate } from '@/components/landlord/applicants';
import { splitName } from '@/lib/names';
import ProtectedRoute from '@/components/ProtectedRoute';

// One place as `/stats/landlord/places` returns it: stored fields only.
interface Place {
    id: string;
    title: string;
    city: string;
    status: string;
    photo_count: number;
    video_count: number;
    dpe_rating: string | null;
    dpe_source: 'ademe' | 'typed' | null;
    pending_applications: number;
    approved_applications: number;
    lease_stage: 'none' | 'drafted' | 'signed';
    move_in_done: boolean;
}

const LANDLORD_ROLES = ['landlord', 'property_manager', 'admin'];

const fetcher = (url: string) => apiClient.client.get(url).then((res) => res.data);

// A plain underlined link with a 44px target, for actions inside lists.
const rowLink = 'inline-flex min-h-11 items-center text-sm font-semibold text-gold-text underline decoration-gold underline-offset-4 hover:text-zinc-950';

const hasMedia = (p: Place) => p.photo_count + p.video_count > 0;

function mediaLine(p: Place, t: Translate) {
    const parts: string[] = [];
    if (p.photo_count > 0) parts.push(p.photo_count === 1 ? t('landlordHome.count.photoOne') : t('landlordHome.count.photoMany', { count: p.photo_count }));
    if (p.video_count > 0) parts.push(p.video_count === 1 ? t('landlordHome.count.videoOne') : t('landlordHome.count.videoMany', { count: p.video_count }));
    return parts.join(' · ');
}

/** The place the thread follows: the one with someone waiting, else one in progress, else the newest. */
function focusPlace(places: Place[]): Place | null {
    return (
        places.find((p) => p.pending_applications > 0) ??
        places.find((p) => p.approved_applications > 0 || p.lease_stage !== 'none') ??
        places[0] ??
        null
    );
}

function Skeleton({ label }: { label: string }) {
    return (
        <div aria-busy="true" className="space-y-8">
            <span className="sr-only" role="status">{label}</span>
            <div className="space-y-3" aria-hidden="true">
                <div className="h-6 w-40 animate-pulse rounded-full bg-zinc-200" />
                <div className="h-12 w-full max-w-md animate-pulse rounded-2xl bg-zinc-200" />
            </div>
            <div className="h-56 animate-pulse rounded-[2rem] bg-zinc-200" aria-hidden="true" />
            <div className="h-40 animate-pulse rounded-[1.75rem] bg-zinc-100" aria-hidden="true" />
        </div>
    );
}

function NextStepPanel({ places, received, verified, t }: { places: Place[]; received: ReceivedApplication[]; verified: boolean; t: Translate }) {
    const { language } = useLanguage();
    const open = received.filter(isOpen);
    const name = (a: ReceivedApplication) => a.tenant?.full_name || t('applicants.anApplicant');
    const place = (a: ReceivedApplication) => a.property?.title || t('applicants.aPlace');

    if (open.length > 0) {
        const label = open.length === 1 ? t('landlordHome.next.oneApplied') : t('landlordHome.next.manyWaiting', { count: open.length });
        if (!verified) {
            return (
                <NextStep
                    label={label}
                    title={t('landlordHome.next.verifyTitle')}
                    body={t('landlordHome.next.verifyBody')}
                    action={<ButtonLink href="/verification" arrow>{t('landlordHome.next.verifyAction')}</ButtonLink>}
                />
            );
        }
        const first = open[0];
        return (
            <NextStep
                label={label}
                title={open.length === 1 ? t('landlordHome.next.oneTitle', { name: name(first), place: place(first) }) : t('landlordHome.next.manyTitle')}
                action={open.length > 2 ? (
                    <ButtonLink href="/applications/received" variant="onInk" arrow>{t('landlordHome.next.seeAll', { count: open.length })}</ButtonLink>
                ) : undefined}
            >
                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {open.slice(0, 2).map((a) => {
                        const checks = applicantChecks(a.tenant, t, language);
                        return (
                            <article key={a.id} className="min-w-0 rounded-3xl border border-zinc-800 bg-zinc-900 p-5">
                                <h3 className="break-words text-xl text-white">{name(a)}</h3>
                                <p className="mt-1 break-words text-sm text-zinc-400">{place(a)}</p>
                                {checks.length > 0 && (
                                    <ul className="mt-3 space-y-2">
                                        {checks.map((c) => (
                                            <li key={c.key} className="flex items-center gap-2 text-sm text-zinc-200">
                                                <TickMark size="sm" />
                                                {c.label}
                                            </li>
                                        ))}
                                    </ul>
                                )}
                                <Link href={`/applications/received#application-${a.id}`} className={buttonClasses('primary', 'mt-4')}>
                                    {t('landlordHome.next.readAnswer')}
                                </Link>
                            </article>
                        );
                    })}
                </div>
                <p className="mt-4 text-sm text-zinc-400">{t('landlordHome.next.resultsOnly')}</p>
            </NextStep>
        );
    }

    const accepted = received.find((a) => a.status === 'approved');
    if (accepted) {
        return (
            <NextStep
                label={t('landlordHome.next.leaseLabel')}
                title={t('landlordHome.next.leaseTitle', { name: name(accepted) })}
                body={t('landlordHome.next.leaseBody')}
                action={<ButtonLink href={`/applications/${accepted.id}/lease`} arrow>{t('landlordHome.next.leaseAction')}</ButtonLink>}
            />
        );
    }

    const drafted = places.find((p) => p.lease_stage === 'drafted');
    if (drafted) {
        return (
            <NextStep
                label={t('landlordHome.next.leaseLabel')}
                title={t('landlordHome.next.signTitle', { place: drafted.title })}
                body={t('landlordHome.next.signBody')}
                action={<ButtonLink href="/leases" arrow>{t('landlordHome.next.signAction')}</ButtonLink>}
            />
        );
    }

    if (places.length === 0) {
        return (
            <NextStep
                label={t('landlordHome.next.label')}
                title={t('landlordHome.next.listTitle')}
                body={t('landlordHome.next.listBody')}
                action={<ButtonLink href="/properties/new" arrow>{t('landlordHome.next.listAction')}</ButtonLink>}
            />
        );
    }

    // Only places still being let are worth filming; archived or let ones are not.
    const unfilmed = places.find((p) => !hasMedia(p) && (p.status === 'draft' || p.status === 'active'));
    if (unfilmed) {
        return (
            <NextStep
                label={t('landlordHome.next.label')}
                title={t('landlordHome.next.filmTitle', { place: unfilmed.title })}
                body={t('landlordHome.next.filmBody')}
                action={<ButtonLink href={`/properties/${unfilmed.id}/edit`} arrow>{t('landlordHome.next.filmAction')}</ButtonLink>}
            />
        );
    }

    const draft = places.find((p) => p.status === 'draft');
    if (draft) {
        return (
            <NextStep
                label={t('landlordHome.next.label')}
                title={t('landlordHome.next.publishTitle', { place: draft.title })}
                body={t('landlordHome.next.publishBody')}
                action={<ButtonLink href={`/properties/${draft.id}`} arrow>{t('landlordHome.next.publishAction')}</ButtonLink>}
            />
        );
    }

    return <NextStep label={t('landlordHome.next.calmLabel')} title={t('landlordHome.next.calmTitle')} body={t('landlordHome.next.calmBody')} />;
}

function PlaceThread({ place, t }: { place: Place | null; t: Translate }) {
    const done = [
        !!place && hasMedia(place),
        !!place && (place.approved_applications > 0 || place.lease_stage !== 'none'),
        place?.lease_stage === 'signed',
        !!place?.move_in_done,
    ];
    const firstOpen = done.indexOf(false);
    const state = (i: number): StepState => (done[i] ? 'done' : i === firstOpen ? 'now' : 'later');

    const energy = place?.dpe_rating && place.dpe_source
        ? <Chip tone="done">{t(place.dpe_source === 'ademe' ? 'landlordHome.thread.energyLookedUp' : 'landlordHome.thread.energyTyped', { cls: place.dpe_rating })}</Chip>
        : undefined;

    let applicantsBody: string;
    if (done[1]) applicantsBody = t('landlordHome.thread.applicantsDone');
    else if (!place || place.status !== 'active') applicantsBody = t('landlordHome.thread.applicantsUnpublished');
    else if (place.pending_applications > 0) applicantsBody = t('landlordHome.thread.applicantsWaiting', { count: place.pending_applications });
    else applicantsBody = t('landlordHome.thread.applicantsNone');

    let leaseBody: string;
    if (place?.lease_stage === 'signed') leaseBody = t('landlordHome.thread.leaseSigned');
    else if (place?.lease_stage === 'drafted') leaseBody = t('landlordHome.thread.leaseDrafted');
    else if (state(2) === 'now') leaseBody = t('landlordHome.thread.leaseNow');
    else leaseBody = t('landlordHome.thread.leaseLater');

    const stops: Stop[] = [
        {
            title: t('landlordHome.thread.filmed'),
            body: place && hasMedia(place) ? mediaLine(place, t) : t('landlordHome.thread.filmedNow'),
            state: state(0),
            extra: energy,
        },
        {
            title: t('landlordHome.thread.applicants'),
            body: applicantsBody,
            state: state(1),
            extra: place && place.pending_applications + place.approved_applications > 0
                ? <Link href="/applications/received" className={rowLink}>{t('landlordHome.thread.seeApplicants')}</Link>
                : undefined,
        },
        {
            title: t('landlordHome.thread.lease'),
            body: leaseBody,
            state: state(2),
            extra: place && place.lease_stage !== 'none'
                ? <Link href="/leases" className={rowLink}>{t('landlordHome.thread.seeLease')}</Link>
                : undefined,
        },
        {
            title: t('landlordHome.thread.moveIn'),
            body: place?.move_in_done ? t('landlordHome.thread.moveInDone') : t('landlordHome.thread.moveInLater'),
            state: state(3),
            extra: place?.lease_stage === 'signed' ? <Link href="/leases" className={rowLink}>{t('inventory.link')}</Link> : undefined,
        },
    ];

    const label = place ? t('landlordHome.thread.label', { place: place.title }) : t('landlordHome.thread.labelNoPlace');
    return (
        <section aria-labelledby="landlord-thread">
            <p id="landlord-thread" className="mb-4 break-words text-[11px] font-bold uppercase tracking-[0.22em] text-gold-text">{label}</p>
            <StopThread
                label={label}
                stops={stops}
                stateLabels={{ done: t('ui.stop.done'), now: t('ui.stop.now'), later: t('ui.stop.later') }}
            />
        </section>
    );
}

function PlaceCard({ place, t }: { place: Place; t: Translate }) {
    const edit = `/properties/${place.id}/edit`;
    // 'archived' (and any status this screen does not know) reads as archived, never as a draft to publish.
    const statusKey = ['active', 'draft', 'rented'].includes(place.status) ? place.status : 'inactive';
    const media = hasMedia(place);
    return (
        <Card className="!p-5">
            <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                    <h3 className="break-words text-xl text-zinc-950">{place.title}</h3>
                    <p className="mt-0.5 text-sm">{place.city}</p>
                </div>
                <Chip tone={place.status === 'active' ? 'done' : 'plain'}>{t(`landlordHome.places.status.${statusKey}`)}</Chip>
            </div>
            <div className="mt-3">
                <TickList ruled label={t('landlordHome.places.readiness', { place: place.title })}>
                    <TickRow
                        done={media}
                        detail={media ? mediaLine(place, t) : undefined}
                        action={media ? undefined : <Link href={edit} className={rowLink}>{t('landlordHome.places.film')}</Link>}
                    >
                        {media ? t('landlordHome.places.filmed') : t('landlordHome.places.noMedia')}
                    </TickRow>
                    <TickRow
                        done={!!place.dpe_rating}
                        detail={place.dpe_rating ? t(place.dpe_source === 'ademe' ? 'landlordHome.places.fromAdeme' : 'landlordHome.places.typed') : undefined}
                        action={place.dpe_rating ? undefined : <Link href={edit} className={rowLink}>{t('landlordHome.places.addEnergy')}</Link>}
                    >
                        {place.dpe_rating ? t('landlordHome.places.energy', { cls: place.dpe_rating }) : t('landlordHome.places.noEnergy')}
                    </TickRow>
                    <TickRow
                        done={place.status === 'active' || place.status === 'rented'}
                        action={place.status === 'draft' ? <Link href={`/properties/${place.id}`} className={rowLink}>{t('landlordHome.places.publish')}</Link> : undefined}
                    >
                        {place.status === 'active'
                            ? t('landlordHome.places.published')
                            : place.status === 'draft'
                                ? t('landlordHome.places.notPublished')
                                : t(`landlordHome.places.status.${statusKey}`)}
                    </TickRow>
                </TickList>
            </div>
            <Link href={edit} className={`${rowLink} mt-1`}>{t('landlordHome.places.edit')}</Link>
        </Card>
    );
}

export default function LandlordHome() {
    return <ProtectedRoute><LandlordHomeContent /></ProtectedRoute>;
}

function LandlordHomeContent() {
    const { user, loading: authLoading } = useAuth();
    const { t } = useLanguage();
    const router = useRouter();
    const isLandlord = !!user && LANDLORD_ROLES.includes(user.role);

    // Tenants never see a flash of this screen: only the skeleton renders until
    // the user is known to be a landlord, and anyone else is sent home.
    React.useEffect(() => {
        if (!authLoading && user && !LANDLORD_ROLES.includes(user.role)) router.replace('/dashboard');
    }, [authLoading, user, router]);

    const places = useSWR<{ places: Place[] }>(isLandlord ? '/stats/landlord/places' : null, fetcher);
    const received = useSWR<ReceivedApplication[]>(isLandlord ? '/applications/received' : null, fetcher);

    if (!user || !isLandlord) return <Skeleton label={t('landlordHome.loading')} />;

    const firstName = splitName(user.full_name, user.first_name).given;
    const header = (
        <PageHeader
            eyebrow={firstName ? t('landlordHome.greeting', { name: firstName }) : t('landlordHome.greetingNoName')}
            title={t('landlordHome.title')}
            accent={t('landlordHome.accent')}
        />
    );

    if (places.error || received.error) {
        return (
            <div className="space-y-8">
                {header}
                <Card role="alert">
                    <h2 className="text-2xl text-zinc-950">{t('landlordHome.error.title')}</h2>
                    <p className="mt-2">{t('landlordHome.error.body')}</p>
                    <Button variant="secondary" className="mt-4" onClick={() => { places.mutate(); received.mutate(); }}>
                        {t('landlordHome.error.retry')}
                    </Button>
                </Card>
            </div>
        );
    }

    if (!places.data || !received.data) {
        return (
            <div className="space-y-8">
                {header}
                <Skeleton label={t('landlordHome.loading')} />
            </div>
        );
    }

    const list = places.data.places;
    return (
        <div className="space-y-10">
            {header}
            <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(18rem,23rem)] lg:items-start">
                <div className="min-w-0 space-y-10">
                    <NextStepPanel places={list} received={received.data} verified={!!user.identity_verified} t={t} />
                    <VisitsNotice />
                    <PlaceThread place={focusPlace(list)} t={t} />
                </div>
                {list.length > 0 && (
                    <aside className="min-w-0 space-y-5" aria-labelledby="landlord-places">
                        <h2 id="landlord-places" className="text-2xl text-zinc-950">{t('landlordHome.places.title')}</h2>
                        {list.map((p) => <PlaceCard key={p.id} place={p} t={t} />)}
                        <Card tone="dashed" className="flex flex-wrap items-center justify-between gap-4 !p-5">
                            <div className="min-w-0">
                                <p className="font-display text-xl font-medium text-zinc-950">{t('landlordHome.another.title')}</p>
                                <p className="mt-0.5 text-sm">{t('landlordHome.another.body')}</p>
                            </div>
                            <ButtonLink href="/properties/new" variant="secondary">
                                <Plus className="h-4 w-4" aria-hidden="true" />
                                {t('landlordHome.another.action')}
                            </ButtonLink>
                        </Card>
                    </aside>
                )}
            </div>
        </div>
    );
}
