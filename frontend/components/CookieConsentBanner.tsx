'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import { useLanguage } from '@/lib/LanguageContext';

const COOKIE_NOTICE_KEY = 'roomivo_cookie_consent'; // the name from when there was a choice: whoever answered isn't asked again

function alreadySeen(): boolean {
    try {
        return localStorage.getItem(COOKIE_NOTICE_KEY) !== null;
    } catch {
        return false;
    }
}

/** Says what is kept on the device. Nothing optional is, so there is nothing to choose:
 * a tool that isn't needed for the site to work must bring the choice back, off by default. */
export default function CookieConsentBanner() {
    const { t } = useLanguage();
    const [visible, setVisible] = useState(false);

    // Not over the sign-in and sign-up forms, whose fields it hid.
    const onForm = usePathname()?.startsWith('/auth/') ?? false;
    useEffect(() => {
        if (onForm) {
            setVisible(false);
        } else if (!alreadySeen()) {
            const timer = setTimeout(() => setVisible(true), 1500);
            return () => clearTimeout(timer);
        }
    }, [onForm]);

    // The footer opens it again.
    useEffect(() => {
        const open = () => setVisible(true);
        window.addEventListener('open-cookie-settings', open);
        return () => window.removeEventListener('open-cookie-settings', open);
    }, []);

    const close = () => {
        try {
            localStorage.setItem(COOKIE_NOTICE_KEY, JSON.stringify({ essential: true }));
        } catch { /* storage blocked: the notice comes back on the next visit */ }
        setVisible(false);
    };

    const [before, after] = t('cookies.description').split('{{more}}');

    return (
        <AnimatePresence>
            {visible && (
                <motion.div
                    initial={{ y: 40, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 40, opacity: 0 }}
                    transition={{ type: 'spring', damping: 25, stiffness: 200 }}
                    className="pointer-events-none fixed inset-x-3 bottom-3 z-[90] flex justify-center sm:inset-x-6 sm:bottom-6 lg:justify-end"
                >
                    <section
                        role="region"
                        aria-labelledby="cookie-banner-title"
                        className="pointer-events-auto flex w-full max-w-xl items-center gap-3 rounded-[1.5rem] border border-gold-line bg-paper py-2 pl-4 pr-2 shadow-[0_18px_40px_-22px_rgba(60,42,10,0.55)] sm:gap-4 sm:p-5 lg:max-w-md"
                    >
                        <div className="min-w-0 flex-1">
                            <h2 id="cookie-banner-title" className="text-zinc-950 max-sm:sr-only sm:text-[1.2rem]">{t('cookies.title')}</h2>
                            <p className="text-[13px] leading-snug text-zinc-700 sm:mt-1 sm:text-sm sm:leading-relaxed">
                                {before}
                                <Link href="/legal/cookies" className="font-semibold text-gold-text underline underline-offset-2 hover:text-zinc-950">
                                    {t('cookies.more')}
                                </Link>
                                {after}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={close}
                            className="inline-flex min-h-11 flex-none items-center justify-center rounded-full bg-gold-ink px-5 text-sm font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold focus-visible:ring-offset-2"
                        >
                            {t('cookies.ok')}
                        </button>
                    </section>
                </motion.div>
            )}
        </AnimatePresence>
    );
}
