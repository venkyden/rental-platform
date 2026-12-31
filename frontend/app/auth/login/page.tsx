'use client';

import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Image from 'next/image';
import Link from 'next/link';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { useGoogleSignIn } from '@/lib/useGoogleSignIn';
import { useAuth } from '@/lib/useAuth';
import { isValidEmail } from '@/app/lib/utils/validation';
import { safeRedirectPath } from '@/lib/safeRedirect';
import { apiErrorMessage } from '@/lib/apiError';
import { Button } from '@/components/ui/Button';
import {
    AuthField,
    AuthHeading,
    FormAlert,
    GoogleSlot,
    OrDivider,
    PasswordField,
    googleEnabled,
    inlineLink,
} from '@/components/auth/AuthParts';

function LoginContent() {
    const { t, language } = useLanguage();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { user, checkAuth, logout } = useAuth();

    const [email, setEmail] = useState(() => searchParams.get('email') ?? '');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [invalidField, setInvalidField] = useState<'email' | 'password' | null>(null);
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const inFlight = useRef(false);
    const [stay, setStay] = useState(false);
    const stayRef = useRef(false);
    // Signing in on this page also sets `user`; only someone already signed in is asked who they are.
    const [entering, setEntering] = useState(false);

    const returnUrl = searchParams.get('returnUrl');
    // Where to go after signing in: a safe returnUrl wins, then the server's
    // own suggestion, then the dashboard.
    const destination = useCallback(
        (serverPath?: unknown) => {
            const fromServer = safeRedirectPath(serverPath);
            return returnUrl ? safeRedirectPath(returnUrl, fromServer) : fromServer;
        },
        [returnUrl],
    );

    const handleGoogleResponse = useCallback(
        async (credential: string) => {
            if (inFlight.current) return;
            inFlight.current = true;
            setError('');
            setGoogleLoading(true);
            setEntering(true);
            try {
                const result = await apiClient.googleLogin(credential, undefined, stayRef.current);
                await checkAuth();
                router.push(destination(result.redirect_path));
            } catch (err) {
                setEntering(false);
                setError(apiErrorMessage(err, t, t('auth.login.error.googleFail', undefined, 'Google sign-in failed. Please try again.')));
            } finally {
                inFlight.current = false;
                setGoogleLoading(false);
            }
        },
        [router, t, destination, checkAuth],
    );

    useGoogleSignIn({
        clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
        buttonId: 'google-signin-btn',
        buttonText: 'continue_with',
        locale: language,
        onSuccess: handleGoogleResponse,
        onError: (msg: string) => {
            if (!msg.includes('script')) setError(t('auth.login.error.google', undefined, 'Google sign-in did not return a credential. Please try again.'));
        },
    });

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        // One request at a time: every failed attempt counts towards the
        // server's per-account lockout.
        if (inFlight.current) return;
        setError('');
        setInvalidField(null);

        if (!isValidEmail(email.trim())) {
            setError(t('auth.register.error.emailInvalid', undefined, 'Please enter a valid email address'));
            setInvalidField('email');
            return;
        }
        if (!password) {
            setError(t('auth.login.error.passwordRequired', undefined, 'Please enter your password'));
            setInvalidField('password');
            return;
        }

        inFlight.current = true;
        setLoading(true);
        setEntering(true);
        try {
            const response = await apiClient.login(email.trim(), password, stay);
            await checkAuth();
            router.push(destination(response.redirect_path));
        } catch (err) {
            setEntering(false);
            setError(apiErrorMessage(err, t, t('auth.login.error.loginFail', undefined, 'Login failed. Please try again.')));
        } finally {
            inFlight.current = false;
            setLoading(false);
        }
    }

    const safeReturn = returnUrl ? safeRedirectPath(returnUrl, '') : '';
    const registerHref = safeReturn ? `/auth/register?returnUrl=${encodeURIComponent(safeReturn)}` : '/auth/register';

    if (user && !entering) {
        return (
            <div className="flex flex-col">
                <AuthHeading lead={t('auth.login.already.lead')} accent={t('auth.login.already.accent')} sub={t('auth.login.already.sub', { email: user.email })} />
                <Button arrow className="mt-7 h-[54px] w-full text-[15px]" onClick={() => router.replace(destination())}>{t('auth.login.already.continue')}</Button>
                <Button variant="secondary" className="mt-3 h-[54px] w-full text-[15px]" onClick={() => void logout('/auth/login')}>{t('auth.login.already.change')}</Button>
            </div>
        );
    }

    return (
        <div className="flex flex-col">
            {/* The landing's gold thread with the mark on it. Decorative. */}
            <div className="relative mx-auto h-[120px] w-16" aria-hidden="true">
                <div className="absolute inset-y-0 left-1/2 -ml-px w-0.5 bg-gradient-to-b from-gold to-gold/15" />
                <Image
                    src="/images/roomivo-icon.png"
                    alt=""
                    width={64}
                    height={64}
                    className="absolute left-0 top-7 h-16 w-16 drop-shadow-[0_12px_18px_rgba(120,84,10,0.35)]"
                />
            </div>

            <div className="mt-5">
                <AuthHeading
                    center
                    lead={t('auth.login.titleLead', undefined, 'Welcome')}
                    accent={t('auth.login.titleAccent', undefined, 'back.')}
                    sub={t('auth.login.sub', undefined, "You'll land right where you left off.")}
                />
            </div>

            {searchParams.get('idle') === '1' && <p role="status" className="mt-5 text-center text-[15px] text-zinc-700">{t('auth.login.idle')}</p>}

            {googleEnabled && (
                <div className="mt-7">
                    <GoogleSlot id="google-signin-btn" busy={googleLoading} />
                    <OrDivider />
                </div>
            )}

            <form onSubmit={handleSubmit} noValidate className={googleEnabled ? '' : 'mt-7'}>
                <FormAlert message={error} className="mb-4" />

                <AuthField
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    label={t('auth.login.email', undefined, 'Email')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={invalidField === 'email' || undefined}
                />

                <PasswordField
                    id="password"
                    name="password"
                    autoComplete="current-password"
                    required
                    className="mt-3.5"
                    label={t('auth.login.password', undefined, 'Password')}
                    labelAside={
                        <Link href="/auth/forgot-password" className={inlineLink('text-[13px]')}>
                            {t('auth.login.forgotIt', undefined, 'Forgot it?')}
                        </Link>
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={invalidField === 'password' || undefined}
                />

                <label className="mt-4 flex min-h-11 items-center gap-3 text-sm text-zinc-700">
                    <input type="checkbox" checked={stay} onChange={(e) => { setStay(e.target.checked); stayRef.current = e.target.checked; }} className="h-5 w-5 shrink-0 accent-[#92670a]" />
                    <span>{t('auth.login.stay')}</span>
                </label>

                <Button type="submit" arrow disabled={loading} aria-busy={loading} className="mt-6 h-[54px] w-full text-[15px]">
                    {loading ? t('auth.login.signingIn', undefined, 'Signing in...') : t('auth.login.signIn', undefined, 'Sign in')}
                </Button>
            </form>

            <p className="mt-5 text-center text-sm text-zinc-600">
                {t('auth.login.newHere', undefined, 'New here?')}{' '}
                <Link href={registerHref} className={inlineLink('font-bold')}>
                    {t('auth.login.createAccount', undefined, 'Create an account')}
                </Link>
            </p>

            <p className="mt-10 text-center text-xs">
                <Link href="/auth/forgot-email" className="inline-flex min-h-11 items-center text-[#5f5f68] underline-offset-4 hover:text-zinc-950 hover:underline">
                    {t('auth.login.forgotWhichEmail', undefined, "I don't remember which email I used")}
                </Link>
            </p>
        </div>
    );
}

function LoginFallback() {
    const { t } = useLanguage();
    return (
        <p role="status" className="py-16 text-center text-sm text-zinc-600">
            {t('auth.login.loading', undefined, 'Loading...')}
        </p>
    );
}

export default function LoginPage() {
    return (
        <Suspense fallback={<LoginFallback />}>
            <LoginContent />
        </Suspense>
    );
}
