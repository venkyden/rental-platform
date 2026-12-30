'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';
import { X, Check } from 'lucide-react';

const COOKIE_CONSENT_KEY = 'roomivo_cookie_consent';

type ConsentState = {
    essential: true;
    analytics: boolean;
    preferences: boolean;
};

function getStoredConsent(): ConsentState | null {
    if (typeof window === 'undefined') return null;
    try {
        const raw = localStorage.getItem(COOKIE_CONSENT_KEY);
        if (raw) return JSON.parse(raw);
    } catch {
        return null;
    }
    return null;
}

function storeConsent(consent: ConsentState) {
    localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(consent));
}

export default function CookieConsentBanner() {
    const { t } = useLanguage();
    const [visible, setVisible] = useState(false);
    const [showDetails, setShowDetails] = useState(false);
    const [analytics, setAnalytics] = useState(false);
    const [preferences, setPreferences] = useState(true);

    // Not over the sign-in and sign-up forms, whose fields it hid. Nothing optional
    // runs without a choice, so the question can wait for the next page.
    const onForm = usePathname()?.startsWith('/auth/') ?? false;
    useEffect(() => {
        if (onForm) {
            setVisible(false);
        } else if (!getStoredConsent()) {
            const timer = setTimeout(() => setVisible(true), 1500);
            return () => clearTimeout(timer);
        }
    }, [onForm]);

    // Listen for custom event to reopen settings
    useEffect(() => {
        const handleOpen = () => {
            const stored = getStoredConsent();
            if (stored) {
                setAnalytics(stored.analytics);
                setPreferences(stored.preferences);
            }
            setShowDetails(true);
            setVisible(true);
        };
        window.addEventListener('open-cookie-settings', handleOpen);
        return () => window.removeEventListener('open-cookie-settings', handleOpen);
    }, []);

    const acceptAll = () => {
        const consent: ConsentState = { essential: true, analytics: true, preferences: true };
        storeConsent(consent);
        setVisible(false);
    };

    const rejectOptional = () => {
        const consent: ConsentState = { essential: true, analytics: false, preferences: false };
        storeConsent(consent);
        setVisible(false);
    };

    const saveCustom = () => {
        const consent: ConsentState = { essential: true, analytics, preferences };
        storeConsent(consent);
        setVisible(false);
    };

    const privacyLink = (
        <Link
            href="/legal/privacy"
            className="font-semibold text-gold-text underline underline-offset-2 hover:text-zinc-950"
        >
            {t('cookies.privacyPolicy')}
        </Link>
    );

    const optional = [
        { id: 'analytics', on: analytics, toggle: () => setAnalytics(!analytics) },
        { id: 'preferences', on: preferences, toggle: () => setPreferences(!preferences) },
    ] as const;

    // A compact paper card in the landing look. On a phone it sits at the
    // bottom and stays short (about a quarter of the screen) until the visitor
    // opens the choices; then it scrolls inside itself.
    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    initial={{ y: 40, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 40, opacity: 0 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                    className="pointer-events-none fixed inset-x-3 bottom-3 z-[90] flex justify-center sm:inset-x-6 sm:bottom-6"
                >
                    <section
                        role="region"
                        aria-labelledby="cookie-banner-title"
                        className="pointer-events-auto max-h-[85dvh] w-full max-w-xl overflow-y-auto rounded-[1.5rem] border border-gold-line bg-paper p-4 shadow-[0_18px_40px_-22px_rgba(60,42,10,0.55)] sm:p-5"
                    >
                        <div className="flex items-start justify-between gap-3">
                            <h2 id="cookie-banner-title" className="text-[1.1rem] text-zinc-950 sm:text-[1.2rem]">
                                {t('cookies.title')}
                            </h2>
                            {!showDetails && (
                                <button
                                    type="button"
                                    onClick={() => setVisible(false)}
                                    aria-label={t('cookies.actions.close')}
                                    className="-mr-2 -mt-2 flex h-11 w-11 flex-none items-center justify-center rounded-full text-zinc-600 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
                                >
                                    <X className="h-5 w-5" aria-hidden="true" />
                                </button>
                            )}
                        </div>
                        <p className="mt-1 text-[13px] leading-relaxed text-zinc-700 sm:text-sm">
                            {t('cookies.description').split('{{privacyLink}}').map((part, i, arr) => (
                                <span key={i}>
                                    {part}
                                    {i < arr.length - 1 && privacyLink}
                                </span>
                            ))}
                        </p>

                        {showDetails && (
                            <ul className="mt-4 rounded-[1.25rem] border border-zinc-200 bg-white px-4">
                                <li className="flex items-center justify-between gap-4 border-b border-zinc-200 py-3">
                                    <span>
                                        <span className="block text-sm font-semibold text-zinc-950">{t('cookies.essential.title')}</span>
                                        <span className="block text-[13px] text-zinc-600">{t('cookies.essential.description')}</span>
                                    </span>
                                    <span className="inline-flex flex-none items-center gap-1.5 rounded-full border border-gold-line bg-gold-wash px-3 py-1 text-xs font-semibold text-gold-text">
                                        <Check className="h-3 w-3" strokeWidth={3.5} aria-hidden="true" />
                                        {t('common.requiredByLaw')}
                                    </span>
                                </li>
                                {optional.map((row) => (
                                    <li key={row.id} className="flex items-center justify-between gap-4 border-b border-zinc-200 py-3 last:border-b-0">
                                        <span id={`cookie-${row.id}`}>
                                            <span className="block text-sm font-semibold text-zinc-950">{t(`cookies.${row.id}.title`)}</span>
                                            <span className="block text-[13px] text-zinc-600">{t(`cookies.${row.id}.description`)}</span>
                                        </span>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={row.on}
                                            aria-labelledby={`cookie-${row.id}`}
                                            onClick={row.toggle}
                                            className="flex min-h-11 flex-none items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold rounded-full"
                                        >
                                            <span className={`relative inline-flex h-6 w-11 rounded-full transition-colors ${row.on ? 'bg-gold-ink' : 'bg-zinc-300'}`}>
                                                <span
                                                    aria-hidden="true"
                                                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${row.on ? 'translate-x-5' : 'translate-x-0'}`}
                                                />
                                            </span>
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}

                        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center">
                            <button
                                type="button"
                                onClick={acceptAll}
                                className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full bg-gold-ink px-3 text-sm sm:px-5 font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2 sm:flex-none"
                            >
                                {t('cookies.actions.acceptAll')}
                            </button>
                            <button
                                type="button"
                                onClick={showDetails ? saveCustom : rejectOptional}
                                className="inline-flex min-h-11 items-center justify-center whitespace-nowrap rounded-full border border-zinc-300 bg-white px-3 text-sm sm:px-5 font-bold text-zinc-800 hover:border-gold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:flex-none"
                            >
                                {showDetails ? t('cookies.actions.savePreferences') : t('cookies.actions.essentialOnly')}
                            </button>
                            {!showDetails && (
                                <button
                                    type="button"
                                    onClick={() => setShowDetails(true)}
                                    className="col-span-2 inline-flex min-h-11 items-center justify-center text-sm font-semibold text-gold-text hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold sm:ml-auto sm:w-auto"
                                >
                                    <span className="border-b border-gold pb-0.5">{t('cookies.actions.customize')}</span>
                                </button>
                            )}
                        </div>
                    </section>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
