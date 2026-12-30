'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { apiClient } from '@/lib/api';
import { useLanguage } from '@/lib/LanguageContext';
import { joinName } from '@/lib/names';
import { useGoogleSignIn } from '@/lib/useGoogleSignIn';
import { useAuth } from '@/lib/useAuth';
import { isValidEmail } from '@/app/lib/utils/validation';
import { safeRedirectPath } from '@/lib/safeRedirect';
import { apiErrorMessage } from '@/lib/apiError';
import { isPasswordValid, PASSWORD_MAX_LENGTH } from '@/lib/passwordRules';
import { Button } from '@/components/ui/Button';
import RoleSwitch, { type AccountRole } from '@/components/auth/RoleSwitch';
import PasswordRules from '@/components/auth/PasswordRules';
import {
    AuthField,
    AuthHeading,
    CheckRow,
    FormAlert,
    GoogleSlot,
    OrDivider,
    PasswordField,
    googleEnabled,
    inlineLink,
} from '@/components/auth/AuthParts';

type Field = 'full_name' | 'email' | 'password' | 'terms';

/** Who a new account is for. Agencies sign up here too (founder decision,
 * 2026-10-27); existing accounts are never switched to an agency later. */
type SignupRole = AccountRole | 'property_manager';

const SIGNUP_ROLES: readonly string[] = ['tenant', 'landlord', 'property_manager'];

/** Who the account is for, as said by `?role=`. Without it, ask: never assume a tenant. */
function RegisterContent() {
    const role = useSearchParams().get('role');
    return role && SIGNUP_ROLES.includes(role) ? <RegisterForm chosen={role as SignupRole} /> : <RoleChoice />;
}

function RoleChoice() {
    const { t } = useLanguage();
    const searchParams = useSearchParams();
    const withRole = (role: SignupRole) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set('role', role);
        return `/auth/register?${params.toString()}`;
    };
    const returnUrl = safeRedirectPath(searchParams.get('returnUrl') ?? '', '');
    const choices: AccountRole[] = ['tenant', 'landlord'];
    return (
        <div className="flex flex-col">
            <AuthHeading lead={t('auth.register.choice.lead')} accent={t('auth.register.choice.accent')} />
            <ul className="mt-7 space-y-3">
                {choices.map((role) => (
                    <li key={role}>
                        <Link href={withRole(role)} className="group flex items-center justify-between gap-4 rounded-[1.5rem] border border-zinc-200 bg-white p-5 shadow-sm transition-colors hover:border-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold">
                            <span>
                                <span className="block text-lg font-semibold text-zinc-950">{t(`auth.register.choice.${role}`)}</span>
                                <span className="mt-1 block text-sm text-zinc-600">{t(`auth.register.choice.${role}Sub`)}</span>
                            </span>
                            <ArrowRight className="h-5 w-5 shrink-0 text-gold-ink" aria-hidden="true" />
                        </Link>
                    </li>
                ))}
            </ul>
            <Link href={withRole('property_manager')} className={inlineLink('mt-4 inline-flex min-h-11 items-center self-start text-sm')}>
                {t('auth.register.agencyLink')}
            </Link>
            <SignInLine returnUrl={returnUrl} />
        </div>
    );
}

function SignInLine({ returnUrl }: { returnUrl: string }) {
    const { t } = useLanguage();
    return (
        <p className="mt-5 text-center text-sm text-zinc-600">
            {t('auth.register.hasAccount', undefined, 'Already have an account?')}{' '}
            <Link href={returnUrl ? `/auth/login?returnUrl=${encodeURIComponent(returnUrl)}` : '/auth/login'} className={inlineLink('font-bold')}>
                {t('auth.register.signIn', undefined, 'Sign in')}
            </Link>
        </p>
    );
}

function RegisterForm({ chosen }: { chosen: SignupRole }) {
    const { t, language } = useLanguage();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { checkAuth } = useAuth();

    const returnUrl = searchParams.get('returnUrl');
    const [role, setRole] = useState<SignupRole>(chosen);
    const [givenNames, setGivenNames] = useState('');
    const [surname, setSurname] = useState('');
    const [email, setEmail] = useState(() => searchParams.get('email') ?? '');
    const [password, setPassword] = useState('');
    const [termsAccepted, setTermsAccepted] = useState(false);
    const [marketingConsent, setMarketingConsent] = useState(false);
    const [error, setError] = useState('');
    const [invalid, setInvalid] = useState<Field | null>(null);
    const [loading, setLoading] = useState(false);
    const [googleLoading, setGoogleLoading] = useState(false);
    const inFlight = useRef(false);

    const nameRef = useRef<HTMLInputElement>(null);
    const emailRef = useRef<HTMLInputElement>(null);
    const passwordRef = useRef<HTMLInputElement>(null);
    const termsRef = useRef<HTMLDivElement>(null);

    // Follow the link if it changes while the page is open (e.g. client-side
    // navigation from the landing's "List my place").
    useEffect(() => {
        setRole(chosen);
    }, [chosen]);

    // The Google callback is registered once; read the role through a ref so
    // it always uses the current choice.
    const roleRef = useRef(role);
    roleRef.current = role;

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
            try {
                const result = await apiClient.googleLogin(credential, roleRef.current);
                await checkAuth();
                router.push(destination(result.redirect_path));
            } catch (err) {
                setError(apiErrorMessage(err, t, t('auth.login.error.googleFail', undefined, 'Google sign-in failed. Please try again.')));
            } finally {
                inFlight.current = false;
                setGoogleLoading(false);
            }
        },
        [router, t, checkAuth, destination],
    );

    useGoogleSignIn({
        clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID,
        buttonId: 'google-signup-btn',
        buttonText: 'continue_with',
        locale: language,
        onSuccess: handleGoogleResponse,
        onError: (msg: string) => {
            if (!msg.includes('script')) setError(t('auth.login.error.google', undefined, 'Google sign-in did not return a credential. Please try again.'));
        },
    });

    /** Show one problem, mark its field, and move focus there. */
    function reject(field: Field, message: string) {
        setError(message);
        setInvalid(field);
        const target = { full_name: nameRef, email: emailRef, password: passwordRef }[field as Exclude<Field, 'terms'>];
        if (target?.current) target.current.focus();
        else termsRef.current?.querySelector('input')?.focus();
    }

    async function handleSubmit(e: React.FormEvent) {
        e.preventDefault();
        if (inFlight.current) return;
        setError('');
        setInvalid(null);

        const name = joinName(givenNames, surname);
        const mail = email.trim();
        if (!givenNames.trim()) return reject('full_name', t('auth.register.error.nameRequired', undefined, 'Tell us your name.'));
        if (/[<>]/.test(name) || name.toLowerCase().includes('script')) {
            return reject('full_name', t('auth.apiErrors.nameInvalid', undefined, 'Your name cannot contain the signs < or >.'));
        }
        if (!isValidEmail(mail)) return reject('email', t('auth.register.error.emailInvalid', undefined, 'Please enter a valid email address'));
        if (!isPasswordValid(password)) return reject('password', t('auth.register.error.passwordRules', undefined, 'Your password does not meet every rule yet. Check the list under it.'));
        if (!termsAccepted) return reject('terms', t('auth.register.error.terms', undefined, 'Accept the Terms to create your account.'));

        inFlight.current = true;
        setLoading(true);
        try {
            try {
                await apiClient.register({
                    email: mail,
                    password,
                    full_name: name,
                    first_name: joinName(givenNames, ''),
                    role,
                    marketing_consent: marketingConsent,
                });
            } catch (err) {
                setError(apiErrorMessage(err, t, t('auth.register.error.fail', undefined, 'We could not create your account. Please try again.')));
                return;
            }

            // The account exists from here on. If signing in fails, send the
            // person to the sign-in page rather than offering a second
            // registration that would hit "email already registered".
            try {
                const session = await apiClient.login(mail, password);
                await checkAuth();
                router.push(destination(session.redirect_path));
            } catch {
                const params = new URLSearchParams({ email: mail });
                const safeReturn = returnUrl ? safeRedirectPath(returnUrl, '') : '';
                if (safeReturn) params.set('returnUrl', safeReturn);
                router.push(`/auth/login?${params.toString()}`);
            }
        } finally {
            inFlight.current = false;
            setLoading(false);
        }
    }

    const tenant = role === 'tenant';
    const agency = role === 'property_manager';
    const safeReturn = returnUrl ? safeRedirectPath(returnUrl, '') : '';
    const busy = loading || googleLoading;

    return (
        <div className="flex flex-col">
            <RoleSwitch
                value={agency ? null : role}
                onChange={(r) => { setRole(r); setError(''); }}
                label={t('auth.register.roleLabel', undefined, 'Who is this account for?')}
                disabled={busy}
            />
            {agency ? (
                <p className="mt-3 text-sm text-zinc-700">
                    <span className="font-semibold">{t('auth.register.agencyChosen', undefined, 'Agency account')}</span>
                    {' · '}
                    <button type="button" disabled={busy} onClick={() => setRole('landlord')} className="min-h-11 font-semibold text-gold-text underline underline-offset-2 hover:text-zinc-950">
                        {t('auth.register.agencyUndo', undefined, 'Not an agency?')}
                    </button>
                </p>
            ) : (
                <button type="button" disabled={busy} onClick={() => { setRole('property_manager'); setError(''); }} className="mt-2 min-h-11 self-start text-sm text-zinc-600 underline underline-offset-2 hover:text-zinc-950">
                    {t('auth.register.agencyLink', undefined, 'Managing places for clients? Sign up as an agency')}
                </button>
            )}

            <div className="mt-7">
                <AuthHeading
                    lead={tenant
                        ? t('auth.register.tenantLead', undefined, "Let's find your")
                        : t('auth.register.landlordLead', undefined, "Let's get your")}
                    accent={tenant
                        ? t('auth.register.tenantAccent', undefined, 'real home.')
                        : agency
                            ? t('auth.register.agencyAccent', undefined, 'places seen.')
                            : t('auth.register.landlordAccent', undefined, 'place seen.')}
                    sub={tenant
                        ? t('auth.register.tenantSub', undefined, 'One account for the whole way: rooms, your papers, the lease.')
                        : agency
                            ? t('auth.register.agencySub', undefined, 'For agencies letting places on behalf of their owners. Listing is free.')
                            : t('auth.register.landlordSub', undefined, 'Listing is free. Film it once, then hear from students.')}
                />
            </div>

            {googleEnabled && (
                <div className="mt-7">
                    <GoogleSlot id="google-signup-btn" busy={googleLoading} />
                    <OrDivider />
                </div>
            )}

            <form onSubmit={handleSubmit} noValidate className={googleEnabled ? '' : 'mt-7'}>
                <FormAlert message={error} className="mb-4" />

                <AuthField
                    ref={nameRef}
                    id="given_names"
                    name="given_names"
                    type="text"
                    autoComplete="given-name"
                    required
                    maxLength={100}
                    label={t('auth.register.givenNames', undefined, 'Given names')}
                    hint={t('auth.register.nameHint', undefined, 'Exactly as on your passport or ID card.')}
                    value={givenNames}
                    onChange={(e) => setGivenNames(e.target.value)}
                    aria-invalid={invalid === 'full_name' || undefined}
                />

                <AuthField
                    id="surname"
                    name="surname"
                    type="text"
                    autoComplete="family-name"
                    maxLength={100}
                    className="mt-3.5"
                    label={t('auth.register.surname', undefined, 'Surname')}
                    hint={t('auth.register.surnameHint', undefined, 'Leave this empty only if your ID shows a single name.')}
                    value={surname}
                    onChange={(e) => setSurname(e.target.value)}
                />

                <AuthField
                    ref={emailRef}
                    id="email"
                    name="email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    spellCheck={false}
                    required
                    className="mt-3.5"
                    label={t('auth.register.emailField', undefined, 'Email')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    aria-invalid={invalid === 'email' || undefined}
                />

                <PasswordField
                    ref={passwordRef}
                    id="password"
                    name="password"
                    autoComplete="new-password"
                    required
                    maxLength={PASSWORD_MAX_LENGTH}
                    className="mt-3.5"
                    label={t('auth.register.passwordLabel', undefined, 'Password')}
                    describedBy="password-rules"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    aria-invalid={invalid === 'password' || undefined}
                >
                    <PasswordRules id="password-rules" password={password} />
                </PasswordField>

                <div ref={termsRef} className="mt-5">
                    <CheckRow name="gdprConsent" checked={termsAccepted} onChange={(v) => { setTermsAccepted(v); if (v && invalid === 'terms') { setInvalid(null); setError(''); } }} invalid={invalid === 'terms'}>
                        {t('auth.register.termsBefore', undefined, 'I accept the')}{' '}
                        <Link href="/legal/terms" className={inlineLink()}>{t('auth.register.termsLink', undefined, 'Terms')}</Link>{' '}
                        {t('auth.register.termsMiddle', undefined, 'and I have read')}{' '}
                        <Link href="/legal/privacy" className={inlineLink()}>{t('auth.register.privacyLink', undefined, 'how my data is used')}</Link>.
                    </CheckRow>
                    <CheckRow name="marketingConsent" checked={marketingConsent} onChange={setMarketingConsent}>
                        <span className="text-zinc-600">{t('auth.register.marketingOptIn', undefined, 'Send me the odd bit of news. Optional.')}</span>
                    </CheckRow>
                </div>

                <Button type="submit" arrow disabled={busy} aria-busy={loading} className="mt-6 h-[54px] w-full text-[15px]">
                    {loading ? t('auth.register.signingUp', undefined, 'Creating your account...') : t('auth.register.submit', undefined, 'Create my account')}
                </Button>
            </form>

            <SignInLine returnUrl={safeReturn} />
        </div>
    );
}

function RegisterFallback() {
    const { t } = useLanguage();
    return (
        <p role="status" className="py-16 text-center text-sm text-zinc-600">
            {t('auth.login.loading', undefined, 'Loading...')}
        </p>
    );
}

export default function RegisterPage() {
    return (
        <Suspense fallback={<RegisterFallback />}>
            <RegisterContent />
        </Suspense>
    );
}
