'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/lib/LanguageContext';
import { apiClient } from '@/lib/api';
import { apiErrorMessage } from '@/lib/apiError';
import { Button, ButtonLink } from '@/components/ui/Button';
import { AuthField, AuthHeading, FormAlert, FormNotice, inlineLink } from '@/components/auth/AuthParts';

export default function ForgotEmailPage() {
    const { t } = useLanguage();
    const [fullName, setFullName] = useState('');
    const [phone, setPhone] = useState('');
    const [status, setStatus] = useState<'idle' | 'loading' | 'success'>('idle');
    const [error, setError] = useState('');
    const inFlight = useRef(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (inFlight.current) return;
        setError('');
        if (!fullName.trim() || !phone.trim()) {
            setError(t('auth.forgotEmail.errors.required', undefined, 'Enter both your full name and your phone number.'));
            return;
        }

        inFlight.current = true;
        setStatus('loading');
        try {
            // The server always answers the same way (no account enumeration),
            // so the confirmation stays neutral whatever happened.
            await apiClient.client.post('/auth/forgot-email', {
                full_name: fullName.trim(),
                phone: phone.trim(),
            });
            setStatus('success');
        } catch (err) {
            setError(apiErrorMessage(err, t, t('auth.forgotEmail.errors.default', undefined, 'Something went wrong. Please try again.')));
            setStatus('idle');
        } finally {
            inFlight.current = false;
        }
    }

    if (status === 'success') {
        return (
            <div className="flex flex-col">
                <AuthHeading
                    lead={t('auth.forgotEmail.sentLead', undefined, 'Check your')}
                    accent={t('auth.forgotEmail.sentAccent', undefined, 'inbox.')}
                />
                <FormNotice className="mt-5">
                    {t('auth.forgotEmail.successDesc', undefined, "If an account matches the details you provided, we've sent a reminder to its email address.")}
                </FormNotice>
                <ButtonLink href="/auth/login" variant="secondary" className="mt-7 h-[54px] w-full text-[15px]">
                    {t('auth.forgotPassword.backToSignIn', undefined, 'Back to sign in')}
                </ButtonLink>
            </div>
        );
    }

    return (
        <div className="flex flex-col">
            <AuthHeading
                lead={t('auth.forgotEmail.lead', undefined, 'Find your')}
                accent={t('auth.forgotEmail.accent', undefined, 'email.')}
                sub={t('auth.forgotEmail.desc', undefined, "Enter your registered full name and phone number and we'll send a reminder to the matching email address.")}
            />

            <form onSubmit={handleSubmit} noValidate className="mt-7">
                <FormAlert message={error} className="mb-4" />
                <AuthField
                    id="fullName"
                    name="full_name"
                    type="text"
                    autoComplete="name"
                    required
                    label={t('auth.forgotEmail.fullName', undefined, 'Full name')}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                />
                <AuthField
                    id="phone"
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    required
                    className="mt-3.5"
                    label={t('auth.forgotEmail.phone', undefined, 'Phone number')}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                />
                <Button type="submit" arrow disabled={status === 'loading'} aria-busy={status === 'loading'} className="mt-6 h-[54px] w-full text-[15px]">
                    {status === 'loading' ? t('auth.forgotPassword.sending', undefined, 'Sending...') : t('auth.forgotEmail.submit', undefined, 'Send reminder')}
                </Button>
            </form>

            <p className="mt-5 text-center text-sm text-zinc-600">
                <Link href="/auth/login" className={inlineLink('inline-flex min-h-11 items-center')}>
                    {t('auth.forgotPassword.backToSignIn', undefined, 'Back to sign in')}
                </Link>
            </p>
        </div>
    );
}
