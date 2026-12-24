'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useToast } from '@/lib/ToastContext';
import PremiumLayout from '@/components/PremiumLayout';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useLanguage } from '@/lib/LanguageContext';
import { useAuth } from '@/lib/useAuth';
import { Button, ButtonLink } from '@/components/ui/Button';
import { TickList, TickRow } from '@/components/ui/Tick';
import { CertificateForm } from '@/components/verification/CertificateForm';
import { GuarantorPapers } from '@/components/verification/GuarantorPapers';
import { refusalText } from '@/components/verification/RefusalNote';

const CHOICES = ['visale', 'garantme', 'physical', 'none'] as const;
type Choice = (typeof CHOICES)[number];

interface Guarantor {
    guarantor_type?: Choice | null;
    guarantor_status?: string | null;
    guarantor_data?: { missing?: string[] } | null;
}

export default function GuarantorVerifyPage() {
    const router = useRouter();
    const toast = useToast();
    const { t } = useLanguage();
    const { checkAuth } = useAuth();
    const [step, setStep] = useState<Choice | null>(null);
    const [current, setCurrent] = useState<Guarantor>({});
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);

    const load = async () => {
        try {
            const { data } = await apiClient.client.get<Guarantor>('/verification/status');
            setCurrent(data);
            return data;
        } catch {
            toast.error(t('common.error.genericTitle'));
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        void load().then((data) => {
            // Papers already started: go straight back to them.
            if (data?.guarantor_type === 'physical' && data.guarantor_status === 'pending') setStep('physical');
        });
        // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on arrival
    }, []);

    const finish = async (message: string) => {
        toast.success(message);
        await checkAuth();
        router.push('/verification');
    };

    const choose = async (type: Choice) => {
        setBusy(true);
        try {
            await apiClient.client.post('/verification/guarantor/init', { guarantor_type: type });
            if (type === 'none') return await finish(t('verify.guarantor.noneSaved'));
            if (type === 'physical') await load();
            setStep(type);
        } catch (err) {
            toast.error(refusalText(err, t, t('common.error.genericTitle')));
        } finally {
            setBusy(false);
        }
    };

    const remove = async () => {
        if (!window.confirm(t('verify.guarantor.deleteConfirm'))) return;
        setBusy(true);
        try {
            await apiClient.client.delete('/verification/guarantor');
            toast.success(t('verify.guarantor.removed'));
            setCurrent({});
            setStep(null);
            await checkAuth();
        } catch (err) {
            toast.error(refusalText(err, t, t('common.error.genericTitle')));
        } finally {
            setBusy(false);
        }
    };

    // Picked but never finished, or past its deadline: offer the choices again.
    const { guarantor_type: type, guarantor_status: status } = current;
    const registered = type === 'none' || (type && status && !['unverified', 'expired'].includes(status));

    if (loading) {
        return (
            <div className="flex min-h-screen items-center justify-center bg-paper">
                <Loader2 className="h-8 w-8 animate-spin text-zinc-900" />
            </div>
        );
    }

    return (
        <ProtectedRoute>
            <PremiumLayout withNavbar={false}>
                <meta name="robots" content="noindex" />
                <main className="min-h-screen bg-paper px-4 py-8 sm:py-14">
                    <div className="mx-auto w-full max-w-[40rem]">
                        <button
                            type="button"
                            onClick={() => (step ? setStep(null) : router.push('/verification'))}
                            disabled={busy}
                            className="mb-4 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-zinc-700 hover:text-zinc-950"
                        >
                            <ChevronLeft className="h-4 w-4" aria-hidden="true" /> {t('common.actions.back')}
                        </button>

                        <div className="rounded-[1.75rem] border border-zinc-200 bg-white p-5 sm:p-8">
                            {step === 'visale' || step === 'garantme' ? (
                                <CertificateForm key={step} kind={step} onDone={() => finish(t('verify.guarantor.success'))} />
                            ) : step === 'physical' ? (
                                <>
                                    <GuarantorPapers missing={current.guarantor_data?.missing} onDone={() => finish(t('verify.guarantor.papers.done'))} />
                                    {status === 'pending' && (
                                        <button type="button" onClick={remove} disabled={busy} className="mt-4 min-h-11 text-sm font-semibold text-red-700 underline underline-offset-4">
                                            {t('verify.guarantor.papers.erase')}
                                        </button>
                                    )}
                                </>
                            ) : registered ? (
                                <>
                                    <h1 className="text-[1.75rem] text-zinc-950">{t('verify.guarantor.current')}</h1>
                                    <TickList>
                                        <TickRow done={status === 'verified'} detail={t(`verify.guarantor.state.${type === 'none' ? 'none' : status === 'verified' ? 'checked' : 'unread'}`)}>
                                            {t(`verify.guarantor.${type}`)}
                                        </TickRow>
                                    </TickList>
                                    <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                                        {status === 'submitted' && <Button onClick={() => choose('physical')} disabled={busy}>{t('verify.guarantor.papers.readNow')}</Button>}
                                        <ButtonLink href="/verification" variant={status === 'submitted' ? 'secondary' : 'primary'}>{t('verify.guarantor.backToChecks')}</ButtonLink>
                                        <Button variant="secondary" onClick={remove} disabled={busy}>{t('common.delete')}</Button>
                                    </div>
                                </>
                            ) : (
                                <>
                                    <h1 className="text-[1.75rem] text-zinc-950">{t('verify.guarantor.title')}</h1>
                                    <p className="mt-2 text-[15px] text-zinc-600">{t('verify.guarantor.description')}</p>
                                    <div className="mt-6 space-y-3">
                                        {CHOICES.map((choice) => (
                                            <button
                                                key={choice}
                                                type="button"
                                                onClick={() => choose(choice)}
                                                disabled={busy}
                                                className="flex w-full items-center justify-between gap-4 rounded-[1.5rem] border border-zinc-200 p-5 text-left transition hover:border-gold disabled:opacity-50"
                                            >
                                                <span>
                                                    <span className="block text-[15px] font-semibold text-zinc-950">{t(`verify.guarantor.${choice}`)}</span>
                                                    <span className="mt-1 block text-sm text-zinc-600">{t(`verify.guarantor.${choice}Desc`)}</span>
                                                </span>
                                                <ChevronRight className="h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />
                                            </button>
                                        ))}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </main>
            </PremiumLayout>
        </ProtectedRoute>
    );
}
