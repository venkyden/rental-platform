'use client';

import React, { useRef, useState } from 'react';
import Link from 'next/link';
import { useLanguage } from '@/lib/LanguageContext';
import { apiClient } from '@/lib/api';
import { isValidEmail } from '@/app/lib/utils/validation';
import { apiErrorMessage } from '@/lib/apiError';
import { Button, ButtonLink } from '@/components/ui/Button';
import { AuthField, AuthHeading, FormAlert, FormNotice, inlineLink } from '@/components/auth/AuthParts';

export default function ForgotPasswordPage() {
    const { t } = useLanguage();
    const [email, setEmail] = useState('');
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState('');
    const [invalid, setInvalid] = useState(false);
    const [loading, setLoading] = useState(false);
    const inFlight = useRef(false);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (inFlight.current) return;
        setError('');
        setInvalid(false);

        if (!isValidEmail(email.trim())) {
            setError(t('auth.register.error.emailInvalid', undefined, 'Please enter a valid email address'));
            setInvalid(true);
            return;
        }

        inFlight.current = true;
        setLoading(true);
        try {
            await apiClient.forgotPassword(email.trim());
            setSubmitted(true);
        } catch (err) {
            setError(apiErrorMessage(err, t, t('auth.forgotPassword.errors.default', undefined, 'Failed to send reset email. Please try again.')));
        } finally {
            inFlight.current = false;
            setLoading(false);
        }
    }

    if (submitted) {
        return (
            <div className="flex flex-col" data-testid="success">
                <AuthHeading
                    lead={t('auth.forgotPassword.sentLead', undefined, 'Check your')}
                    accent={t('auth.forgotPassword.sentAccent', undefined, 'inbox.')}
                />
                <FormNotice className="mt-5">
                    {t('auth.forgotPassword.successDesc', { email: email.trim() }, `If an account exists for ${email.trim()}, we've sent password reset instructions.`)}
                </FormNotice>
                <p className="mt-4 text-sm text-zinc-600">
                    {t('auth.forgotPassword.spamHint', undefined, 'Nothing after a few minutes? Look in your spam folder, then try again.')}
                </p>
                <ButtonLink href="/auth/login" variant="secondary" className="mt-7 h-[54px] w-full text-[15px]">
                    {t('auth.forgotPassword.backToSignIn', undefined, 'Back to sign in')}
                </ButtonLink>
            </div>
        );
    }

    return (
        <div className="flex flex-col">
            <AuthHeading
                lead={t('auth.forgotPassword.lead', undefined, 'Forgot your')}
                accent={t('auth.forgotPassword.accent', undefined, 'password?')}
                sub={t('auth.forgotPassword.subtitle', undefined, "Enter your email address and we'll send you a link to reset your password.")}
            />

            <form onSubmit={handleSubmit} noValidate className="mt-7">
                <FormAlert message={error} className="mb-4" />
                <AuthField
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    label={t('auth.forgotPassword.emailLabel', undefined, 'Email')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={invalid || undefined}
                />
                <Button type="submit" arrow disabled={loading} aria-busy={loading} className="mt-6 h-[54px] w-full text-[15px]">
                    {loading ? t('auth.forgotPassword.sending', undefined, 'Sending...') : t('auth.forgotPassword.submit', undefined, 'Send reset link')}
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
