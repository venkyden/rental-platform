'use client';

import { useEffect } from 'react';
import { useLanguage } from '@/lib/LanguageContext';
import { Button, ButtonLink } from '@/components/ui/Button';
import { AuthHeading } from '@/components/auth/AuthParts';

export default function AuthError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    const { t } = useLanguage();

    useEffect(() => {
        console.error('Auth route error:', error);
    }, [error]);

    return (
        <div role="alert" className="flex flex-col">
            <AuthHeading
                lead={t('auth.error.lead', undefined, 'Something')}
                accent={t('auth.error.accent', undefined, 'went wrong.')}
                sub={t('auth.error.description', undefined, 'An unexpected error occurred. Please try again or return to the login page.')}
            />
            <div className="mt-7 flex flex-col gap-3">
                <Button onClick={() => reset()} className="h-[54px] w-full text-[15px]">
                    {t('auth.error.retry', undefined, 'Try again')}
                </Button>
                <ButtonLink href="/auth/login" variant="secondary" className="h-[54px] w-full text-[15px]">
                    {t('auth.error.backToLogin', undefined, 'Back to sign in')}
                </ButtonLink>
            </div>

            {process.env.NODE_ENV === 'development' && (
                <details className="mt-6">
                    <summary className="min-h-11 cursor-pointer select-none text-sm text-zinc-600 hover:text-zinc-950">
                        {t('auth.error.details', undefined, 'Error details')}
                    </summary>
                    <pre className="mt-3 max-h-40 overflow-auto rounded-[14px] bg-ink p-4 font-mono text-xs text-red-300">
                        {error.message}
                        {error.stack && `\n\n${error.stack}`}
                    </pre>
                </details>
            )}
        </div>
    );
}
