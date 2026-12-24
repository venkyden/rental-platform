'use client';

import { forwardRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Eye, EyeOff } from 'lucide-react';
import { useLanguage } from '@/lib/LanguageContext';

/*
 * Small building blocks shared by the sign-in, sign-up and account-recovery
 * screens, drawn in the landing's look: paper, serif headings with a gold
 * italic accent, 14px-radius inputs with visible labels, gold pill actions.
 */

/** The logo with the serif wordmark, drawn locally for the auth screens. */
export function AuthBrand() {
    const { t } = useLanguage();
    return (
        <Link
            href="/"
            aria-label={t('auth.shell.home', undefined, 'Roomivo, home page')}
            className="inline-flex min-h-11 items-center gap-2.5 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
        >
            <Image src="/images/roomivo-icon.png" alt="" width={34} height={34} className="h-[34px] w-[34px]" priority />
            <span className="font-display text-[22px] font-semibold tracking-[-0.01em] text-zinc-950">Roomivo</span>
        </Link>
    );
}

/** Italic gold slogan, serif title with an italic gold end, optional subline. */
export function AuthHeading({ lead, accent, sub, center = false }: { lead: ReactNode; accent?: ReactNode; sub?: ReactNode; center?: boolean }) {
    const { t } = useLanguage();
    const align = center ? 'text-center' : '';
    return (
        <div className={align}>
            <p className="font-display text-[17px] italic text-gold-text">
                {t('landing.footer.slogan', undefined, 'Where your heart wants to live')}
            </p>
            <h1 className="font-display mt-1.5 text-[2.375rem] font-medium leading-[1.02] tracking-[-0.03em] text-zinc-950">
                {lead}
                {accent && <> <span className="italic text-gold-deep">{accent}</span></>}
            </h1>
            {sub && <p className={`mt-3 text-[15px] leading-relaxed text-zinc-600 ${center ? 'mx-auto max-w-[24rem]' : ''}`}>{sub}</p>}
        </div>
    );
}

const inputBase =
    'block h-12 w-full rounded-[14px] border border-zinc-200 bg-white px-4 text-base text-zinc-950 placeholder:text-[#857046] transition-colors focus:border-gold focus:outline-none focus:ring-2 focus:ring-gold/30 aria-[invalid=true]:border-red-700 disabled:opacity-60';

export const inputClass = `mt-1.5 ${inputBase}`;

export const labelClass = 'block text-[13px] font-semibold text-zinc-700';

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
    id: string;
    label: ReactNode;
    /** Shown on the label's line, right-aligned (e.g. "Forgot it?"). */
    labelAside?: ReactNode;
    hint?: ReactNode;
}

/** A labelled text input. */
export const AuthField = forwardRef<HTMLInputElement, FieldProps>(function AuthField({ id, label, labelAside, hint, className = '', ...rest }, ref) {
    const hintId = hint ? `${id}-hint` : undefined;
    return (
        <div className={className}>
            <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={id} className={labelClass}>{label}</label>
                {labelAside}
            </div>
            <input ref={ref} id={id} aria-describedby={hintId} className={inputClass} {...rest} />
            {hint && <p id={hintId} className="mt-1.5 text-[13px] text-zinc-600">{hint}</p>}
        </div>
    );
});

/** A labelled password input with a show/hide button. */
export const PasswordField = forwardRef<HTMLInputElement, Omit<FieldProps, 'type'> & { describedBy?: string; children?: ReactNode }>(function PasswordField(
    { id, label, labelAside, describedBy, children, className = '', ...rest },
    ref,
) {
    const { t } = useLanguage();
    const [shown, setShown] = useState(false);
    return (
        <div className={className}>
            <div className="flex items-baseline justify-between gap-3">
                <label htmlFor={id} className={labelClass}>{label}</label>
                {labelAside}
            </div>
            <div className="relative mt-1.5">
                <input
                    ref={ref}
                    id={id}
                    type={shown ? 'text' : 'password'}
                    aria-describedby={describedBy}
                    className={`${inputBase} pr-14`}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    {...rest}
                />
                <button
                    type="button"
                    onClick={() => setShown((s) => !s)}
                    aria-label={shown ? t('auth.common.hidePassword', undefined, 'Hide password') : t('auth.common.showPassword', undefined, 'Show password')}
                    aria-pressed={shown}
                    aria-controls={id}
                    className="absolute right-1 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full text-zinc-500 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                >
                    {shown ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
                </button>
            </div>
            {children}
        </div>
    );
});

/** An error line announced to assistive technology. Renders nothing when empty. */
export function FormAlert({ message, className = '' }: { message: string; className?: string }) {
    if (!message) return null;
    return (
        <div role="alert" className={`rounded-[14px] border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800 ${className}`}>
            {message}
        </div>
    );
}

/** A neutral confirmation line, announced politely. */
export function FormNotice({ children, className = '' }: { children: ReactNode; className?: string }) {
    return (
        <div role="status" className={`rounded-[14px] border border-gold-line bg-gold-wash px-4 py-3 text-sm font-medium text-gold-text ${className}`}>
            {children}
        </div>
    );
}

/** "or with your email" rule between the Google button and the form. */
export function OrDivider() {
    const { t } = useLanguage();
    return (
        <div className="my-5 flex items-center gap-3 text-xs text-[#5f5f68]">
            <span className="h-px flex-1 bg-zinc-200" aria-hidden="true" />
            {t('auth.shell.orEmail', undefined, 'or with your email')}
            <span className="h-px flex-1 bg-zinc-200" aria-hidden="true" />
        </div>
    );
}

/** Whether Google sign-in is configured for this build. */
export const googleEnabled = Boolean(process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID);

/**
 * The slot Google's own button renders into (a white pill, "Continue with
 * Google"), with a line under it while the sign-in is being checked.
 */
export function GoogleSlot({ id, busy }: { id: string; busy: boolean }) {
    const { t } = useLanguage();
    return (
        <div>
            <div className="flex min-h-[52px] items-center justify-center">
                <div id={id} className="flex w-full justify-center" />
            </div>
            {busy && (
                <p role="status" className="mt-2 text-center text-sm text-zinc-600">
                    {t('auth.login.connectingGoogle', undefined, 'Connecting to Google...')}
                </p>
            )}
        </div>
    );
}

/** A checkbox with its label text beside it; the whole row is clickable. */
export function CheckRow({ name, checked, onChange, children, invalid = false, describedBy }: {
    name: string;
    checked: boolean;
    onChange: (checked: boolean) => void;
    children: ReactNode;
    invalid?: boolean;
    describedBy?: string;
}) {
    return (
        <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1 text-[13px] leading-[1.45] text-zinc-700">
            <input
                type="checkbox"
                name={name}
                checked={checked}
                onChange={(e) => onChange(e.target.checked)}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                className="mt-0.5 h-5 w-5 flex-none cursor-pointer accent-gold-ink"
            />
            <span>{children}</span>
        </label>
    );
}

/** Classes for an inline gold text link inside auth copy. */
export function inlineLink(className = '') {
    return `font-semibold text-gold-text underline-offset-4 hover:text-zinc-950 hover:underline ${className}`;
}
