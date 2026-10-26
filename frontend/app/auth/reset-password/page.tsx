'use client';

import React, { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { apiErrorMessage } from '@/lib/apiError';
import { isPasswordValid, PASSWORD_MAX_LENGTH } from '@/lib/passwordRules';
import { Button, ButtonLink } from '@/components/ui/Button';
import PasswordRules from '@/components/auth/PasswordRules';
import { AuthHeading, FormAlert, FormNotice, PasswordField, inlineLink } from '@/components/auth/AuthParts';

function ResetPasswordContent() {
    const { t } = useLanguage();
    const router = useRouter();
    const searchParams = useSearchParams();
    const token = searchParams.get('token') ?? '';

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [invalid, setInvalid] = useState<'password' | 'confirm' | null>(null);
    const [loading, setLoading] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState('');
    const inFlight = useRef(false);

    // After a successful reset, move on to sign-in.
    useEffect(() => {
        if (!success) return;
        const timer = setTimeout(() => router.push('/auth/login'), 3000);
        return () => clearTimeout(timer);
    }, [success, router]);

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (inFlight.current) return;
        setError('');
        setInvalid(null);

        if (!isPasswordValid(password)) {
            setError(t('auth.register.error.passwordRules', undefined, 'Your password does not meet every rule yet. Check the list under it.'));
            setInvalid('password');
            return;
        }
        if (password !== confirmPassword) {
            setError(t('auth.resetPassword.errors.match', undefined, 'Passwords do not match'));
            setInvalid('confirm');
            return;
        }

        inFlight.current = true;
        setLoading(true);
        try {
            await apiClient.resetPassword(token, password);
            setSuccess(true);
        } catch (err) {
            setError(apiErrorMessage(err, t, t('auth.resetPassword.errors.default', undefined, 'Failed to reset password. The link may be expired.')));
        } finally {
            inFlight.current = false;
            setLoading(false);
        }
    }

    if (success) {
        return (
            <div className="flex flex-col">
                <AuthHeading
                    lead={t('auth.resetPassword.doneLead', undefined, 'Password')}
                    accent={t('auth.resetPassword.doneAccent', undefined, 'changed.')}
                />
                <FormNotice className="mt-5">
                    {t('auth.resetPassword.successDesc', undefined, "Your password has been reset successfully. You'll be redirected to the login page shortly.")}
                </FormNotice>
                <ButtonLink href="/auth/login" arrow className="mt-7 h-[54px] w-full text-[15px]">
                    {t('auth.resetPassword.signInNow', undefined, 'Sign in now')}
                </ButtonLink>
            </div>
        );
    }

    if (!token) {
        return (
            <div className="flex flex-col">
                <AuthHeading
                    lead={t('auth.resetPassword.badLinkLead', undefined, 'This link')}
                    accent={t('auth.resetPassword.badLinkAccent', undefined, 'does not work.')}
                />
                <FormAlert className="mt-5" message={t('auth.resetPassword.errors.invalidLink', undefined, 'Invalid reset link. Please request a new password reset.')} />
                <ButtonLink href="/auth/forgot-password" arrow className="mt-7 h-[54px] w-full text-[15px]">
                    {t('auth.resetPassword.requestNew', undefined, 'Request new reset link')}
                </ButtonLink>
            </div>
        );
    }

    return (
        <div className="flex flex-col">
            <AuthHeading
                lead={t('auth.resetPassword.lead', undefined, 'Choose a new')}
                accent={t('auth.resetPassword.accent', undefined, 'password.')}
                sub={t('auth.resetPassword.subtitle', undefined, 'Enter your new password below')}
            />

            <form onSubmit={handleSubmit} noValidate className="mt-7">
                <FormAlert message={error} className="mb-4" />

                <PasswordField
                    id="password"
                    name="password"
                    autoComplete="new-password"
                    required
                    maxLength={PASSWORD_MAX_LENGTH}
                    label={t('auth.resetPassword.newPasswordLabel', undefined, 'New password')}
                    describedBy="password-rules"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={invalid === 'password' || undefined}
                >
                    <PasswordRules id="password-rules" password={password} />
                </PasswordField>

                <PasswordField
                    id="confirmPassword"
                    name="confirmPassword"
                    autoComplete="new-password"
                    required
                    maxLength={PASSWORD_MAX_LENGTH}
                    className="mt-3.5"
                    label={t('auth.resetPassword.confirmPasswordLabel', undefined, 'Confirm password')}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    aria-invalid={invalid === 'confirm' || undefined}
                />

                <Button type="submit" arrow disabled={loading} aria-busy={loading} className="mt-6 h-[54px] w-full text-[15px]">
                    {loading ? t('auth.resetPassword.resetting', undefined, 'Saving...') : t('auth.resetPassword.submit', undefined, 'Save my new password')}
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

function LoadingFallback() {
    const { t } = useLanguage();
    return (
        <p role="status" className="py-16 text-center text-sm text-zinc-600">
            {t('common.loading', undefined, 'Loading...')}
        </p>
    );
}

export default function ResetPasswordPage() {
    return (
        <Suspense fallback={<LoadingFallback />}>
            <ResetPasswordContent />
        </Suspense>
    );
}
