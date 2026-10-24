'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import OnboardingQuestionnaire from '@/components/OnboardingQuestionnaire';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import PremiumLayout from '@/components/PremiumLayout';
import LanguageSwitcher from '@/components/LanguageSwitcher';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import RoleSwitch, { type AccountRole } from '@/components/auth/RoleSwitch';
import { AuthBrand, AuthHeading, CheckRow, FormAlert, inlineLink } from '@/components/auth/AuthParts';

/** Only the two public roles can be picked here; agency tooling is switched off. */
function publicRole(role: unknown): AccountRole | null {
    const r = String(role ?? '').toLowerCase();
    return r === 'tenant' || r === 'landlord' ? r : null;
}

export default function OnboardingPage() {
    const [step, setStep] = useState<'welcome' | 'questionnaire'>('welcome');
    const { user, loading, switchRole } = useAuth();
    const router = useRouter();
    const { t } = useLanguage();
    // No preselection until the user has loaded: a hard-coded 'tenant' here
    // would silently flip a landlord's account on "Start".
    const [selectedRole, setSelectedRole] = useState<AccountRole | null>(null);
    const roleTouched = useRef(false);
    const [acceptedTerms, setAcceptedTerms] = useState(false);
    const [isProcessing, setIsProcessing] = useState(false);
    const [error, setError] = useState('');
    const [initialResponses, setInitialResponses] = useState<Record<string, unknown>>({});
    const [loadingResume, setLoadingResume] = useState(true);
    const inFlight = useRef(false);

    // Preselect the account's current role once it is known, unless the
    // person has already picked one.
    useEffect(() => {
        if (user && !roleTouched.current) setSelectedRole(publicRole(user.role));
    }, [user]);

    // Signed out: onboarding needs an account.
    useEffect(() => {
        if (!loading && !user) router.replace('/auth/login?returnUrl=%2Fonboarding');
    }, [loading, user, router]);

    const userId = user?.id;
    useEffect(() => {
        if (!userId) {
            setLoadingResume(false);
            return;
        }
        let cancelled = false;
        apiClient.client.get('/onboarding/resume')
            .then((res) => {
                if (!cancelled && res.data?.responses) setInitialResponses(res.data.responses);
            })
            .catch((err) => {
                console.error('Failed to load resume onboarding state', err);
                if (!cancelled) setError(t('onboarding.error.resumeFailed', undefined, "We couldn't restore your previous answers. You may need to start again."));
            })
            .finally(() => {
                if (!cancelled) setLoadingResume(false);
            });
        return () => { cancelled = true; };
        // Load once per account, not on every language change.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userId]);

    const handleComplete = async (responses: Record<string, unknown>) => {
        await apiClient.client.post('/onboarding/complete', { responses });
        router.push('/dashboard');
    };

    const handleStart = async () => {
        if (inFlight.current) return;
        setError('');
        if (!selectedRole) {
            setError(t('onboarding.intro.pickRole', undefined, 'Choose who this account is for.'));
            return;
        }
        if (!acceptedTerms) {
            setError(t('onboarding.error.acceptTerms', undefined, 'Please accept the Privacy Policy and Terms of Service to continue.'));
            return;
        }

        inFlight.current = true;
        setIsProcessing(true);
        try {
            if (selectedRole !== user?.role) {
                // Stay on onboarding: the questionnaire comes next.
                await switchRole(selectedRole, { navigate: false });
            }
            setStep('questionnaire');
        } catch {
            setError(t('onboarding.error.roleSwitch', undefined, 'We could not save who this account is for. Please try again.'));
        } finally {
            inFlight.current = false;
            setIsProcessing(false);
        }
    };

    const header = (
        <div className="flex flex-wrap items-center justify-between gap-3">
            <AuthBrand />
            <LanguageSwitcher />
        </div>
    );

    if (loading || loadingResume || !user) {
        return (
            <PremiumLayout withNavbar={false}>
                <div className="mx-auto w-full max-w-[560px]">
                    {header}
                    <p role="status" className="py-20 text-center text-sm text-zinc-600">
                        {t('onboarding.intro.loading', undefined, 'Loading your answers...')}
                    </p>
                </div>
            </PremiumLayout>
        );
    }

    if (step === 'questionnaire' && selectedRole) {
        return (
            <PremiumLayout withNavbar={false}>
                <div className="mx-auto w-full max-w-[640px]">
                    {header}
                    <div className="mt-8">
                        <OnboardingQuestionnaire userType={selectedRole} initialResponses={initialResponses} onCompleteAction={handleComplete} />
                    </div>
                </div>
            </PremiumLayout>
        );
    }

    return (
        <PremiumLayout withNavbar={false}>
            <div className="mx-auto flex w-full max-w-[560px] flex-col pb-8">
                {header}

                <div className="mt-8 sm:mt-10">
                    <RoleSwitch
                        value={selectedRole}
                        onChange={(r) => { roleTouched.current = true; setSelectedRole(r); setError(''); }}
                        label={t('onboarding.intro.roleLabel', undefined, 'Who is this account for?')}
                        disabled={isProcessing}
                    />
                </div>

                <div className="mt-7">
                    <AuthHeading
                        lead={t('onboarding.intro.lead', undefined, 'Welcome to')}
                        accent={t('onboarding.intro.accent', undefined, 'Roomivo.')}
                        sub={t('onboarding.intro.sub', undefined, 'A few quick questions so your space shows what matters to you. About two minutes, and you can skip any of them.')}
                    />
                </div>

                <div className="mt-6">
                    <CheckRow name="terms" checked={acceptedTerms} onChange={(v) => { setAcceptedTerms(v); setError(''); }}>
                        {t('onboarding.intro.termsBefore', undefined, 'I accept the')}{' '}
                        <Link href="/legal/terms" className={inlineLink()}>{t('onboarding.intro.termsLink', undefined, 'Terms')}</Link>{' '}
                        {t('onboarding.intro.termsMiddle', undefined, 'and I have read')}{' '}
                        <Link href="/legal/privacy" className={inlineLink()}>{t('onboarding.intro.privacyLink', undefined, 'how my data is used')}</Link>.
                    </CheckRow>
                </div>

                <FormAlert message={error} className="mt-4" />

                <Button arrow onClick={handleStart} disabled={isProcessing} aria-busy={isProcessing} className="mt-6 h-[54px] w-full text-[15px]">
                    {isProcessing ? t('onboarding.intro.starting', undefined, 'One moment...') : t('onboarding.intro.start', undefined, 'Start')}
                </Button>

                <PendingInvitesSection />
            </div>
        </PremiumLayout>
    );
}

interface Invite {
    id: string;
    token: string;
    landlord_name: string;
}

function PendingInvitesSection() {
    const [invites, setInvites] = useState<Invite[]>([]);
    const { t } = useLanguage();

    useEffect(() => {
        apiClient.client.get('/team/my-invites')
            .then((res) => setInvites(Array.isArray(res.data) ? res.data : []))
            .catch((err) => console.error('Failed to fetch invites:', err));
    }, []);

    if (invites.length === 0) return null;

    return (
        <section className="mt-10" aria-labelledby="pending-invites">
            <h2 id="pending-invites" className="text-[1.3rem] text-zinc-950">
                {t('onboarding.pendingInvites', undefined, 'Pending invitations')}
            </h2>
            <ul className="mt-3 space-y-3">
                {invites.map((invite) => (
                    <li key={invite.id}>
                        <Card className="flex items-center justify-between gap-4 !p-5">
                            <p className="min-w-0 text-[15px] font-semibold text-zinc-950">
                                {t('onboarding.intro.inviteFrom', { name: invite.landlord_name }, `Invitation from ${invite.landlord_name}`)}
                            </p>
                            <Link
                                href={`/invite/${encodeURIComponent(invite.token)}`}
                                aria-label={t('onboarding.intro.inviteOpen', undefined, 'Open the invitation')}
                                className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-gold-ink text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
                            >
                                <ArrowRight className="h-4 w-4" aria-hidden="true" />
                            </Link>
                        </Card>
                    </li>
                ))}
            </ul>
        </section>
    );
}
