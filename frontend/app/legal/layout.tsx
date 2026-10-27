'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLanguage } from '@/lib/LanguageContext';
import PremiumLayout from '@/components/PremiumLayout';

/**
 * The shell for every /legal/* page: the app's own Navbar (via PremiumLayout,
 * so there is one header only), then a quiet row of links between the legal
 * pages, then the page itself. Pages render their content without a shell.
 */
export default function LegalLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { t } = useLanguage();

    const navItems = [
        { key: 'privacy', path: '/legal/privacy' },
        { key: 'terms', path: '/legal/terms' },
        { key: 'cgv', path: '/legal/cgv' },
        { key: 'cookies', path: '/legal/cookies' },
        { key: 'gdpr', path: '/legal/gdpr' },
        { key: 'notice', path: '/legal/mentions-legales' },
    ];

    return (
        <PremiumLayout withNavbar={true}>
            <nav aria-label={t('legal.nav.label')}>
                {/* Wraps on phones, so every legal page is visible without a sideways swipe. */}
                <ul className="flex flex-wrap gap-x-6 border-b border-zinc-200">
                    {navItems.map((item) => {
                        const active = pathname === item.path;
                        return (
                            <li key={item.path}>
                                <Link
                                    href={item.path}
                                    aria-current={active ? 'page' : undefined}
                                    className={`-mb-px inline-flex min-h-11 items-center border-b-2 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold ${
                                        active ? 'border-gold-ink text-zinc-950' : 'border-transparent text-zinc-600 hover:text-zinc-950'
                                    }`}
                                >
                                    {t(`legal.nav.${item.key}`)}
                                </Link>
                            </li>
                        );
                    })}
                </ul>
            </nav>
            {children}
        </PremiumLayout>
    );
}
