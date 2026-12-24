'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { apiErrorMessage } from '@/lib/apiError';
import { ButtonLink } from '@/components/ui/Button';
import { AuthHeading, FormAlert, FormNotice } from '@/components/auth/AuthParts';

function VerifyEmailContent() {
    const { t } = useLanguage();
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token');
    const [status, setStatus] = useState<'verifying' | 'success' | 'error'>(token ? 'verifying' : 'error');
    const [message, setMessage] = useState('');

    useEffect(() => {
        if (!token) {
            setStatus('error');
            setMessage(t('auth.verifyEmail.errors.noToken', undefined, 'This link is missing its code. Open the link from the email again.'));
            return;
        }

        let cancelled = false;
        let timer: ReturnType<typeof setTimeout> | undefined;

        apiClient.client.get('/auth/verify-email', { params: { token } })
            .then(() => {
                if (cancelled) return;
                setStatus('success');
                timer = setTimeout(() => {
                    router.push(apiClient.getToken() ? '/dashboard' : '/auth/login');
                }, 3000);
            })
            .catch((err) => {
                if (cancelled) return;
                setStatus('error');
                setMessage(apiErrorMessage(err, t, t('auth.verifyEmail.errors.default', undefined, 'Failed to verify email. The link may have expired.')));
            });

        return () => {
            cancelled = true;
            if (timer) clearTimeout(timer);
        };
        // t changes with the language; re-running would re-send the token.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [token, router]);

    if (status === 'verifying') {
        return (
            <div className="flex flex-col">
                <AuthHeading
                    lead={t('auth.verifyEmail.checkingLead', undefined, 'Checking')}
                    accent={t('auth.verifyEmail.checkingAccent', undefined, 'your link.')}
                />
                <p role="status" className="mt-5 text-[15px] text-zinc-600">
                    {t('auth.verifyEmail.verifying', undefined, 'Verifying your email...')}
                </p>
            </div>
        );
    }

    if (status === 'success') {
        return (
            <div className="flex flex-col">
                <AuthHeading
                    lead={t('auth.verifyEmail.doneLead', undefined, 'Email')}
                    accent={t('auth.verifyEmail.doneAccent', undefined, 'confirmed.')}
                />
                <FormNotice className="mt-5">
                    {t('auth.verifyEmail.redirecting', undefined, 'Taking you on in a moment.')}
                </FormNotice>
                <ButtonLink href={apiClient.getToken() ? '/dashboard' : '/auth/login'} arrow className="mt-7 h-[54px] w-full text-[15px]">
                    {t('common.continue', undefined, 'Continue')}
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
            <p className="mt-4 text-sm text-zinc-600">
                {t('auth.verifyEmail.failedHint', undefined, 'Sign in and ask for a new confirmation email from your account.')}
            </p>
            <ButtonLink href="/auth/login" arrow className="mt-7 h-[54px] w-full text-[15px]">
                {t('auth.verifyEmail.goToLogin', undefined, 'Go to sign in')}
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

export default function VerifyEmailPage() {
    return (
        <Suspense fallback={<LoadingFallback />}>
            <VerifyEmailContent />
        </Suspense>
    );
}
