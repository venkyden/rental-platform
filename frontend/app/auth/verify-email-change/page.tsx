'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { apiErrorMessage } from '@/lib/apiError';
import { ButtonLink } from '@/components/ui/Button';
import { AuthHeading, FormAlert, FormNotice } from '@/components/auth/AuthParts';

function VerifyEmailChangeContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token');
    const { t } = useLanguage();

    const [status, setStatus] = useState<'loading' | 'success' | 'error'>(token ? 'loading' : 'error');
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (!token) {
            setStatus('error');
            setMessage(t('auth.verifyEmailChange.missingToken', undefined, 'Verification token is missing. Please check your email link.'));
            return;
        }

        let cancelled = false;
        let timer: ReturnType<typeof setTimeout> | undefined;

        apiClient.client.post('/auth/confirm-email-change', { token })
            .then(() => {
                if (cancelled) return;
                setStatus('success');
                timer = setTimeout(() => router.push('/profile'), 3000);
            })
            .catch((err) => {
                if (cancelled) return;
                setStatus('error');
                setMessage(apiErrorMessage(err, t, t('auth.verifyEmailChange.failedDesc', undefined, 'Failed to verify email change. The link may have expired.')));
            });

        return () => {
            cancelled = true;
            if (timer) clearTimeout(timer);
        };
        // t changes with the language; re-running would re-send the token.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token, router]);

    if (status === 'loading') {
        return (
            <div className="flex flex-col">
                <AuthHeading
                    lead={t('auth.verifyEmail.checkingLead', undefined, 'Checking')}
                    accent={t('auth.verifyEmail.checkingAccent', undefined, 'your link.')}
                />
                <p role="status" className="mt-5 text-[15px] text-zinc-600">
                    {t('auth.verifyEmailChange.verifyingDesc', undefined, 'Verifying your new email address...')}
                </p>
            </div>
        );
    }

    if (status === 'success') {
        return (
            <div className="flex flex-col">
                <AuthHeading
                    lead={t('auth.verifyEmailChange.doneLead', undefined, 'Email')}
                    accent={t('auth.verifyEmailChange.doneAccent', undefined, 'updated.')}
                />
                <FormNotice className="mt-5">
                    {t('auth.verifyEmailChange.successDesc', undefined, 'Your email address has been successfully updated!')}
                </FormNotice>
                <ButtonLink href="/profile" arrow className="mt-7 h-[54px] w-full text-[15px]">
                    {t('auth.verifyEmailChange.toProfile', undefined, 'Go to my profile')}
                </ButtonLink>
            </div>
        );
    }

    return (
        <div className="flex flex-col">
            <AuthHeading
                lead={t('auth.verifyEmail.failedLead', undefined, 'This link')}
                accent={t('auth.verifyEmail.failedAccent', undefined, 'did not work.')}
            />
            <FormAlert className="mt-5" message={message} />
            <ButtonLink href="/settings/account" arrow className="mt-7 h-[54px] w-full text-[15px]">
                {t('auth.verifyEmailChange.returnToSettings', undefined, 'Return to settings')}
            </ButtonLink>
        </div>
    );
}

function LoadingFallback() {
    const { t } = useLanguage();
    return (
        <p role="status" className="py-16 text-center text-sm text-zinc-600">
            {t('common.loading', undefined, 'Loading...')}
        </p>
    );
}

export default function VerifyEmailChangePage() {
    return (
        <Suspense fallback={<LoadingFallback />}>
            <VerifyEmailChangeContent />
        </Suspense>
    );
}
