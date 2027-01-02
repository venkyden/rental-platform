'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { apiClient } from '@/lib/api';
import { useAuth } from '@/lib/useAuth';
import { useLanguage } from '@/lib/LanguageContext';
import { Button } from '@/components/ui/Button';
import { FormAlert, inlineLink } from './AuthParts';
import TermsCheck from './TermsCheck';

/** Open to someone who hasn't accepted: reading the terms, getting help, leaving with their data. */
const OPEN = /^\/(auth|legal|support|settings\/privacy)(\/|$)/;

/** Asks a signed-in person who hasn't accepted the current terms: new Google accounts, and older ones. */
export default function TermsGate() {
    const { user } = useAuth();
    const pathname = usePathname();
    // `false`, not missing: a server that doesn't know the field yet asks nothing.
    return user?.terms_accepted === false && !OPEN.test(pathname) ? <TermsQuestion /> : null;
}

function TermsQuestion() {
    const { logout, checkAuth } = useAuth();
    const { t } = useLanguage();
    const dialog = useRef<HTMLDialogElement>(null);
    const [checked, setChecked] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    // On top of the page, which keeps what was typed in it.
    useEffect(() => { dialog.current?.showModal(); }, []);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        if (busy) return;
        if (!checked) return setError(t('termsGate.required'));
        setBusy(true);
        setError('');
        try {
            await apiClient.acceptTerms();
            await checkAuth();
        } catch {
            setError(t('termsGate.failed'));
        } finally {
            setBusy(false);
        }
    }

    return (
        <dialog
            ref={dialog}
            aria-labelledby="terms-gate-title"
            onCancel={(e) => e.preventDefault()}
            onClose={() => dialog.current?.showModal()} // a second Escape closes it all the same
            className="m-auto w-[calc(100%-1.5rem)] max-w-md rounded-[1.5rem] border border-gold-line bg-paper p-6 text-zinc-900 shadow-2xl backdrop:bg-zinc-950/60 sm:p-8"
        >
            <form onSubmit={submit} noValidate>
                <h2 id="terms-gate-title" className="text-[1.6rem] leading-tight text-zinc-950">{t('termsGate.title')}</h2>
                <p className="mb-4 mt-2 text-sm leading-relaxed text-zinc-700">{t('termsGate.body')}</p>
                <FormAlert message={error} className="mb-3" />
                <TermsCheck checked={checked} onChange={(v) => { setChecked(v); setError(''); }} invalid={Boolean(error) && !checked} />
                <Button type="submit" disabled={busy} aria-busy={busy} className="mt-5 h-[54px] w-full text-[15px]">{t('termsGate.submit')}</Button>
            </form>
            <p className="mt-4 flex flex-wrap items-center justify-center gap-x-5 text-sm text-zinc-700">
                <button type="button" onClick={() => void logout()} className={inlineLink('min-h-11')}>{t('termsGate.signOut')}</button>
                <Link href="/settings/privacy" className={inlineLink('inline-flex min-h-11 items-center')}>{t('termsGate.leave')}</Link>
            </p>
        </dialog>
    );
}
