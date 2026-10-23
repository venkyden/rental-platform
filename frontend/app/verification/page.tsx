'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, Loader2 } from 'lucide-react';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { useToast } from '@/lib/ToastContext';
import { apiClient } from '@/lib/api';
import ProtectedRoute from '@/components/ProtectedRoute';
import PremiumLayout from '@/components/PremiumLayout';
import VerificationUpload from '@/components/VerificationUpload';
import IntlSolvencyUpload from '@/components/IntlSolvencyUpload';
import CredentialSharePanel from '@/components/CredentialSharePanel';
import { PageHeader } from '@/components/ui/PageHeader';
import { StepBar, type Step } from '@/components/ui/StepBar';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { Stamp } from '@/components/ui/Stamp';
import { TickList, TickRow } from '@/components/ui/Tick';
import { TallLink } from '@/components/tenant/TallLink';
import { QuietSkeleton } from '@/components/tenant/TenantHome';
import { bandKey, guarantorState, type GuarantorState, type VerificationStatus } from '@/components/tenant/journey';

type CheckId = 'identity' | 'income' | 'guarantor' | 'property';

export default function VerificationPage() {
    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={true}>
                <ChecksHub />
            </PremiumLayout>
        </ProtectedRoute>
    );
}

function ChecksHub() {
    const { user, checkAuth } = useAuth();
    const { t } = useLanguage();
    const toast = useToast();

    const [load, setLoad] = useState<'loading' | 'error' | 'ready'>('loading');
    const [status, setStatus] = useState<VerificationStatus | null>(null);
    const [active, setActive] = useState<CheckId | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [intlIncome, setIntlIncome] = useState(false);
    const [credential, setCredential] = useState<{ credentialId: string; expiresAt: string; subjectRole: string } | null>(null);
    const [issuing, setIssuing] = useState(false);

    const fetchStatus = useCallback(async (quiet = false) => {
        if (!quiet) setLoad('loading');
        try {
            const res = await apiClient.client.get('/verification/status');
            setStatus(res.data);
            setLoad('ready');
        } catch {
            if (!quiet) setLoad('error');
        }
    }, []);

    useEffect(() => {
        fetchStatus();
    }, [fetchStatus]);

    const handleSuccess = async () => {
        toast.success(t('verification.hub.toast.done'));
        setRefreshKey((k) => k + 1);
        await checkAuth();
        await fetchStatus(true);
    };

    const handleIssue = async () => {
        setIssuing(true);
        try {
            const res = await apiClient.client.post('/credentials/issue-mine');
            setCredential({ credentialId: res.data.credential_id, expiresAt: res.data.expires_at, subjectRole: res.data.subject_role });
        } catch {
            toast.error(t('verification.hub.share.error'));
        } finally {
            setIssuing(false);
        }
    };

    if (!user) return null;

    const isTenant = user.role === 'tenant';
    const owner = user.role === 'landlord' || user.role === 'property_manager';

    const identityDone = Boolean(status?.identity_verified);
    const incomeDone = Boolean(status?.solvency_verified);
    const propertyDone = Boolean(status?.ownership_verified);
    const guarantor = guarantorState(status);
    const guarantorDone = guarantor === 'checked' || guarantor === 'sent' || guarantor === 'none';
    const band = bandKey(status);
    const incomeDetail = band ? t(`tenantHome.bands.${band}`) : t('tenantHome.sees.incomeDetail');

    const checks: { id: CheckId; done: boolean }[] = [
        { id: 'identity', done: identityDone },
        ...(isTenant ? [{ id: 'income' as const, done: incomeDone }, { id: 'guarantor' as const, done: guarantorDone }] : []),
        ...(owner ? [{ id: 'property' as const, done: propertyDone }] : []),
    ];
    // Open on the first check still to do; once everything is done, on identity.
    const current: CheckId = active ?? checks.find((c) => !c.done)?.id ?? 'identity';
    const currentIndex = checks.findIndex((c) => c.id === current);

    const steps: Step[] = checks.map((c) => ({
        label: t(`verification.hub.steps.${c.id}`),
        state: c.done ? 'done' : c.id === current ? 'now' : 'later',
    }));

    const rowText = (id: CheckId): { label: string; detail?: string } => {
        switch (id) {
            case 'identity':
                return identityDone
                    ? { label: t('verification.hub.identity.done'), detail: t('verification.hub.identity.detail') }
                    : { label: t('verification.hub.list.identityTodo') };
            case 'income':
                return incomeDone ? { label: t('verification.hub.income.done'), detail: incomeDetail } : { label: t('verification.hub.list.incomeTodo') };
            case 'guarantor':
                return guarantorRow(guarantor, t);
            case 'property':
                return propertyDone
                    ? { label: t('verification.hub.property.done'), detail: t('verification.hub.property.detail') }
                    : { label: t('verification.hub.list.propertyTodo') };
        }
    };

    return (
        <div className="space-y-8 pb-6">
            <div className="flex items-center justify-between gap-3">
                <Link
                    href="/dashboard"
                    className="-ml-2 inline-flex min-h-11 items-center gap-1 rounded-full px-2 text-sm font-semibold text-zinc-700 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                    {t('verification.hub.back')}
                </Link>
                {load === 'ready' && (
                    <span className="text-[13px] font-semibold text-zinc-600">
                        {t('verification.hub.stepOf', { current: currentIndex + 1, total: checks.length })}
                    </span>
                )}
            </div>

            <PageHeader title={t('verification.hub.title')} accent={t('verification.hub.accent')} subtitle={t('verification.hub.subtitle')} />

            {load === 'loading' && <QuietSkeleton label={t('verification.hub.loading')} />}

            {load === 'error' && (
                <Card role="alert" className="max-w-xl">
                    <h2 className="text-[1.4rem] text-zinc-950">{t('verification.hub.error.title')}</h2>
                    <p className="mt-2 text-[15px] text-zinc-600">{t('verification.hub.error.body')}</p>
                    <Button variant="secondary" className="mt-5" onClick={() => fetchStatus()}>
                        {t('verification.hub.error.retry')}
                    </Button>
                </Card>
            )}

            {load === 'ready' && (
                <>
                    <StepBar steps={steps} label={t('verification.hub.stepsLabel')} />

                    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
                        {/* The list of checks doubles as the way to open each one. */}
                        <section aria-labelledby="checks-list" className="min-w-0 rounded-[1.75rem] border border-zinc-200 bg-white p-5 lg:col-start-2 lg:row-start-1">
                            <h2 id="checks-list" className="text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-600">
                                {t('verification.hub.list.title')}
                            </h2>
                            <TickList>
                                {checks.map((c) => {
                                    const row = rowText(c.id);
                                    const isCurrent = c.id === current;
                                    const verb = c.done ? t('verification.hub.list.view') : t('verification.hub.list.start');
                                    return (
                                        <TickRow
                                            key={c.id}
                                            done={c.done}
                                            detail={row.detail}
                                            action={
                                                <button
                                                    type="button"
                                                    onClick={() => setActive(c.id)}
                                                    aria-pressed={isCurrent}
                                                    aria-label={`${t(`verification.hub.steps.${c.id}`)}: ${verb}`}
                                                    className={`min-h-11 flex-none rounded-full px-4 text-[13px] font-bold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                                                        isCurrent ? 'bg-ink text-white' : 'border border-zinc-300 bg-white text-zinc-800 hover:border-gold'
                                                    }`}
                                                >
                                                    {verb}
                                                </button>
                                            }
                                        >
                                            {row.label}
                                        </TickRow>
                                    );
                                })}
                            </TickList>
                        </section>

                        <section aria-labelledby="check-panel" className="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1">
                            <h2 id="check-panel" className="text-zinc-950">
                                {t(`verification.hub.${current}.title`)}{' '}
                                <span className="italic text-gold-deep">{t(`verification.hub.${current}.accent`)}</span>
                            </h2>

                            {current === 'identity' &&
                                (identityDone ? (
                                    <DoneBlock label={t('verification.hub.identity.done')} detail={t('verification.hub.identity.detail')} note={t('verification.hub.identity.kept')} />
                                ) : (
                                    <>
                                        <p className="mt-2 max-w-[36rem] text-[15px] text-zinc-600">{t('verification.hub.identity.intro')}</p>
                                        <div className="mt-6">
                                            <VerificationUpload key={`identity-${refreshKey}`} verificationType="identity" onSuccessAction={handleSuccess} user={user} />
                                        </div>
                                    </>
                                ))}

                            {current === 'income' &&
                                (!identityDone ? (
                                    <Locked text={t('verification.hub.income.locked')} cta={t('verification.hub.lockedCta')} onClick={() => setActive('identity')} />
                                ) : incomeDone ? (
                                    <DoneBlock label={t('verification.hub.income.done')} detail={incomeDetail} note={t('verification.hub.income.kept')} />
                                ) : (
                                    <>
                                        <p className="mt-2 max-w-[36rem] text-[15px] text-zinc-600">{t('verification.hub.income.intro')}</p>
                                        <fieldset className="mt-5 grid gap-2.5 sm:grid-cols-2">
                                            <legend className="sr-only">{t('verification.hub.income.optionsLabel')}</legend>
                                            {([false, true] as const).map((abroad) => {
                                                const picked = intlIncome === abroad;
                                                const key = abroad ? 'abroad' : 'french';
                                                return (
                                                    <button
                                                        key={key}
                                                        type="button"
                                                        aria-pressed={picked}
                                                        onClick={() => setIntlIncome(abroad)}
                                                        className={`flex min-h-11 items-start gap-3 rounded-[1.25rem] p-4 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                                                            picked ? 'border-2 border-gold bg-gold-wash' : 'border border-zinc-200 bg-white hover:border-gold'
                                                        }`}
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className={`mt-0.5 h-5 w-5 flex-none rounded-full ${picked ? 'border-[6px] border-gold-ink bg-white' : 'border-2 border-zinc-400'}`}
                                                        />
                                                        <span>
                                                            <span className="block text-[15px] font-bold text-zinc-950">{t(`verification.hub.income.${key}.title`)}</span>
                                                            <span className="mt-0.5 block text-[13px] leading-snug text-zinc-600">{t(`verification.hub.income.${key}.note`)}</span>
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </fieldset>
                                        <div className="mt-6">
                                            {intlIncome ? (
                                                <IntlSolvencyUpload key={`intl-${refreshKey}`} onSuccessAction={handleSuccess} />
                                            ) : (
                                                <VerificationUpload key={`income-${refreshKey}`} verificationType="employment" onSuccessAction={handleSuccess} user={user} />
                                            )}
                                        </div>
                                    </>
                                ))}

                            {current === 'guarantor' &&
                                (!identityDone ? (
                                    <Locked text={t('verification.hub.guarantor.locked')} cta={t('verification.hub.lockedCta')} onClick={() => setActive('identity')} />
                                ) : guarantor === 'optional' ? (
                                    <>
                                        <p className="mt-2 max-w-[36rem] text-[15px] text-zinc-600">{t('verification.hub.guarantor.intro')}</p>
                                        <ButtonLink href="/verify/guarantor" arrow className="mt-5">
                                            {t('verification.hub.guarantor.add')}
                                        </ButtonLink>
                                    </>
                                ) : (
                                    <>
                                        <div className="mt-4 rounded-[1.5rem] border border-zinc-200 bg-white px-5 py-2">
                                            <TickList>
                                                <TickRow done={guarantor === 'checked'} detail={guarantorRow(guarantor, t).detail}>
                                                    {guarantorRow(guarantor, t).label}
                                                </TickRow>
                                            </TickList>
                                        </div>
                                        <TallLink href="/verify/guarantor" className="mt-3">
                                            {guarantor === 'started' ? t('verification.hub.guarantor.continue') : t('verification.hub.guarantor.manage')}
                                        </TallLink>
                                    </>
                                ))}

                            {current === 'property' && (
                                <>
                                    {propertyDone && (
                                        <DoneBlock label={t('verification.hub.property.done')} detail={t('verification.hub.property.detail')} note={t('verification.hub.property.limit')} />
                                    )}
                                    <p className="mt-4 max-w-[36rem] text-[15px] text-zinc-600">
                                        {propertyDone ? t('verification.hub.property.another') : t('verification.hub.property.intro')}
                                    </p>
                                    <div className="mt-6">
                                        <VerificationUpload key={`property-${refreshKey}`} verificationType="property" onSuccessAction={handleSuccess} user={user} />
                                    </div>
                                </>
                            )}

                            {isTenant && (current === 'income' || current === 'guarantor') && (
                                <p className="mt-6 text-[13px] leading-relaxed text-zinc-600">{t('verification.hub.visale')}</p>
                            )}
                        </section>

                        <section aria-labelledby="checks-sees" className="min-w-0 rounded-[1.75rem] border border-gold-line bg-gold-wash p-5 lg:col-start-2 lg:row-start-2">
                            <h2 id="checks-sees" className="text-[1.25rem] text-zinc-950">
                                {owner ? t('verification.hub.sees.landlordTitle') : t('verification.hub.sees.tenantTitle')}
                            </h2>
                            <TickList>
                                <TickRow done={identityDone} detail={identityDone ? t('verification.hub.identity.detail') : undefined}>
                                    {identityDone ? t('verification.hub.identity.done') : t('verification.hub.list.identityTodo')}
                                </TickRow>
                                {isTenant && (
                                    <TickRow done={incomeDone} detail={incomeDone ? incomeDetail : undefined}>
                                        {incomeDone ? t('verification.hub.income.done') : t('verification.hub.list.incomeTodo')}
                                    </TickRow>
                                )}
                                {isTenant && guarantor === 'checked' && <TickRow>{t('verification.hub.guarantor.certificate')}</TickRow>}
                                {owner && (
                                    <TickRow done={propertyDone} detail={propertyDone ? t('verification.hub.property.detail') : undefined}>
                                        {propertyDone ? t('verification.hub.property.done') : t('verification.hub.list.propertyTodo')}
                                    </TickRow>
                                )}
                            </TickList>
                            <p className="mt-2 text-[13px] text-zinc-600">{t('verification.hub.sees.note')}</p>
                            {(identityDone || incomeDone || propertyDone) && (
                                <Stamp className="mt-4" line1={t('tenantHome.sees.stampLine1')} line2={t('tenantHome.sees.stampLine2')} />
                            )}
                        </section>
                    </div>

                    {identityDone && (
                        <section aria-labelledby="share-title" className="max-w-2xl">
                            <Card>
                                <h2 id="share-title" className="text-[1.4rem] text-zinc-950">{t('verification.hub.share.title')}</h2>
                                <p className="mt-2 text-[15px] text-zinc-600">{t('verification.hub.share.body')}</p>
                                {credential ? (
                                    <div className="mt-5">
                                        <CredentialSharePanel credentialId={credential.credentialId} subjectRole={credential.subjectRole} expiresAt={credential.expiresAt} />
                                    </div>
                                ) : (
                                    <Button variant="dark" className="mt-5" onClick={handleIssue} disabled={issuing}>
                                        {issuing && <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden="true" />}
                                        {issuing ? t('verification.hub.share.working') : t('verification.hub.share.cta')}
                                    </Button>
                                )}
                            </Card>
                        </section>
                    )}

                    <section aria-labelledby="keep-title" className="max-w-2xl border-t border-zinc-200 pt-6">
                        <h2 id="keep-title" className="text-[11px] font-bold uppercase tracking-[0.22em] text-zinc-600">{t('verification.hub.keep.title')}</h2>
                        <ul className="mt-3 space-y-2 text-[14px] leading-relaxed text-zinc-700">
                            <li>{t('verification.hub.keep.identityIncome')}</li>
                            {isTenant && <li>{t('verification.hub.keep.guarantor')}</li>}
                            {owner && <li>{t('verification.hub.keep.property')}</li>}
                        </ul>
                    </section>
                </>
            )}
        </div>
    );
}

function guarantorRow(state: GuarantorState, t: (k: string) => string): { label: string; detail?: string } {
    switch (state) {
        case 'checked':
            return { label: t('verification.hub.guarantor.certificate'), detail: t('verification.hub.guarantor.certificateDetail') };
        case 'sent':
            return { label: t('verification.hub.guarantor.sent'), detail: t('verification.hub.guarantor.sentDetail') };
        case 'started':
            return { label: t('verification.hub.guarantor.started'), detail: t('verification.hub.guarantor.startedDetail') };
        case 'none':
            return { label: t('verification.hub.guarantor.none'), detail: t('verification.hub.guarantor.noneDetail') };
        default:
            return { label: t('verification.hub.list.guarantorTodo') };
    }
}

function DoneBlock({ label, detail, note }: { label: string; detail: string; note: string }) {
    return (
        <div className="mt-4 rounded-[1.5rem] border border-zinc-200 bg-white px-5 py-2">
            <TickList>
                <TickRow detail={detail}>{label}</TickRow>
            </TickList>
            <p className="pb-3 text-[13px] text-zinc-600">{note}</p>
        </div>
    );
}

function Locked({ text, cta, onClick }: { text: string; cta: string; onClick: () => void }) {
    return (
        <Card tone="dashed" className="mt-4 bg-white/60">
            <p className="text-[15px] text-zinc-700">{text}</p>
            <Button variant="secondary" className="mt-4" onClick={onClick}>
                {cta}
            </Button>
        </Card>
    );
}
